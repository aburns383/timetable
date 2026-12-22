/* ═══════════════════════════════════════════════════════════════════
   Shared theme + accessibility layer.

   Every page loads this in <head> so the look is applied before first
   paint and follows you between the timetable, home, notes and games.
   It owns nothing page-specific — just reads settings and paints <html>.
   ═══════════════════════════════════════════════════════════════════ */
(() => {
"use strict";

const LS = {
  skin:'tt.skin', mode:'tt.mode', zen:'tt.zen', custom:'tt.custom',
  textScale:'tt.textscale', zoom:'tt.zoom', contrast:'tt.contrast', motion:'tt.motion',
  view:'tt.view', outline:'tt.outline', header:'tt.header'
};

const get = (k, d) => {
  try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }
  catch { return d; }
};
/* true only while syncPull writes server values in, so those writes don't
   bounce straight back out as a push. */
let pulling = false;
/* keys this page has written itself: newer than anything the server had when the page opened */
const touched = new Set();
const set = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  if (!pulling && k.startsWith('tt.') && !SYNC_SKIP.has(k)){ touched.add(k); scheduleSync(); }
};

/* the version on the shared files this script loads itself (each theme's
   stylesheet in /skins, fx.js and its scenes); the pages carry the same one */
const ASSET_V = '20261222a';

/* Every theme, in the picker's order; `custom` last so it lands bottom-right.
   css:  its stylesheet, /skins/<css>.css (Plain, Classic and Glass are in theme.css)
   font: Google Fonts families it uses, fetched when it's chosen
   ic / is: its own icons (Icon colour: tile = a colour each, accent = the
         theme's colour; Icon style: icons or emoji), unless Display overrides them
   both: has a light and a dark version (false: always dark)
   legacy: an original, as the theme was before it was redrawn; not in the
         picker's grid, but in the Original themes row under it (origBox) */
/* held back for now (not finished): their files stay, but they're out of the picker and a saved choice reads as Plain.
   Take an id out of this list to bring that theme back. */
const HIDDEN_SKINS = ['apple'];
/* mod: true: still being made. Only moderators see it (in the Theme finder's own group); for anyone else
   it's in no list, though a saved choice of one still works. Take mod off to release it. */
const SKINS = [
  { id:'plain',     name:'Plain',     both:true, ic:'tile', is:'icons' },
  { id:'studio',    name:'Studio',    both:true, ic:'accent', is:'icons', css:'studio' },
  { id:'apple',     name:'Apple',     both:true, ic:'accent', is:'icons', css:'apple' },
  { id:'classic',   name:'Classic',   both:true, ic:'tile', is:'emoji' },
  { id:'glass',     name:'Glass',     both:true, ic:'accent', is:'icons' },
  { id:'paper',     name:'Notebook',  both:true, ic:'tile', is:'emoji', css:'paper', font:'family=Caveat:wght@500;700&family=Patrick+Hand' },
  { id:'coquette',  name:'Coquette',  both:true, ic:'accent', is:'icons', css:'coquette', font:'family=Playfair+Display:ital,wght@0,500;0,600;1,400;1,500&family=Pinyon+Script' },
  { id:'skeuo',     name:'Skeuomorphism', both:true, ic:'tile', is:'icons', css:'skeuo' },
  { id:'aero',      name:'Frutiger Aero', darkName:'Frutiger Evil', both:true, ic:'tile', is:'icons', css:'aero', font:'family=Hind:wght@300;400;500;600' },
  { id:'y2k',       name:'Y2K Futurism', both:true, ic:'accent', is:'icons', css:'y2k', font:'family=Michroma&family=Sora:wght@400;600;700' },
  { id:'softclub',  name:'Gen X Soft Club', both:true, ic:'accent', is:'icons', css:'softclub', font:'family=Lexend+Giga:wght@300;400&family=Arimo:ital,wght@0,400;0,700;1,400&family=Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900' },
  { id:'vapor',     name:'Vaporwave', both:true, ic:'tile', is:'emoji', css:'vapor', font:'family=VT323&family=DotGothic16' },
  { id:'editorial', name:'Editorial', both:true, ic:'accent', is:'icons', css:'editorial', font:'family=Instrument+Serif:ital@0;1&family=Jost:wght@400;500;600' },
  { id:'swiss',     name:'Swiss',     both:true, ic:'accent', is:'icons', css:'swiss', font:'family=Inter+Tight:wght@400;500;600;700;800' },
  { id:'deco',      name:'Art Deco',  both:true, ic:'accent', is:'icons', css:'deco', font:'family=Big+Shoulders+Display:wght@500;700;900&family=Josefin+Sans:wght@400;600;700' },
  { id:'brutal',    name:'Neo Brutalism', both:true, ic:'tile', is:'icons', css:'brutal', font:'family=Archivo+Black&family=Space+Grotesk:wght@400;500;700' },
  { id:'maximal',   name:'Maximalism', both:true, ic:'tile', is:'icons', css:'maximal', font:'family=Archivo:wdth,wght@62..125,100..900&family=Instrument+Serif:ital@0;1' },
  { id:'scifi',     name:'Techwear', both:false, ic:'accent', is:'icons', css:'scifi', font:'family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@500;600;700;800&family=Doto:wght@500;700;900&family=JetBrains+Mono:wght@400;700' },
  /* Synthwave: real-time 3D behind each page (fx/synth.js, Three.js), so a note says what it costs (lookRow). Released 2026-11-23. */
  { id:'synth',     name:'Synthwave', both:false, ic:'accent', is:'icons', css:'synth', font:'family=Syncopate:wght@700&family=Saira:wght@400;500;600;700',
    note:'Its 3D backgrounds use more battery than other themes. Animation off shows a still picture instead.' },
  { id:'terminal',  name:'Terminal',  both:false, ic:'accent', is:'icons', css:'terminal', font:'family=JetBrains+Mono:wght@400;700' },
  { id:'blueprint', name:'Blueprint', both:false, ic:'accent', is:'icons', css:'blueprint', font:'family=Space+Mono:wght@400;700' },
  { id:'dorfic',    name:'DORFic',    both:true, ic:'tile', is:'icons', css:'dorfic', font:'family=Nunito:ital,wght@0,400;0,600;0,800;0,900;1,800' },
  { id:'eco',       name:'Frutiger Eco', both:true, ic:'tile', is:'icons', css:'eco', font:'family=Cabin:wght@400;500;600;700' },
  { id:'xp',        name:'Windows XP', both:true, ic:'tile', is:'icons', css:'xp', js:'xp' },
  { id:'bauhaus',   name:'Bauhaus',   both:true, ic:'tile', is:'icons', css:'bauhaus', font:'family=Jost:wght@400;500;600;700;800' },
  { id:'destijl',   name:'De Stijl',  both:true, ic:'tile', is:'icons', css:'destijl', font:'family=Work+Sans:wght@400;500;600;800' },
  { id:'decon',     name:'Deconstructivism', both:true, ic:'accent', is:'icons', css:'decon', font:'family=Syne:wght@400;500;700;800' },
  /* Vectorheart: late-90s techno flyers and game sleeves, flat: bundles of bars at 45/60 degrees, chevrons, rings, halftone,
     panels cut at a corner with an outline echo (skins/vector.css; the margins' pictures from tools/vector/gen.mjs) */
  { id:'vector',    name:'Vectorheart', both:true, ic:'accent', is:'icons', css:'vector', js:'posters', font:'family=Tektur:wdth,wght@75..100,400..900&family=Bai+Jamjuree:ital,wght@0,400;0,500;0,600;0,700;1,400' },
  /* Surrealism: real landscapes with one unexplainable thing in each (skins/surreal.css, tools/surreal/render.py) */
  { id:'surreal',   name:'Surrealism', mod:true, both:true, only:'light', ic:'accent', is:'icons', css:'surreal', js:'surreal', font:'family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,500;1,9..144,300&family=IBM+Plex+Mono:wght@400;500' },
  /* Acid Graphix: the rave flyer revived in 3D, one rendered chrome object a page on a smeared, grained field (skins/acid.css, tools/acid/) */
  { id:'acid',      name:'Acid Graphix', both:true, ic:'accent', is:'icons', css:'acid', js:'posters', font:'family=Anybody:wdth,wght@50..150,400..900' },
  /* Cyberpunk: the grungier counterpart to Techwear, a ministry poster on a concrete wall: one pale ink and one red (by day, black and pink-violet) on a near-black sheet that scrolls
     as one piece, a halftone plate across each page with its name cut into it in giant rounded capitals (skins/grunge.css; every page has a picture of its own;
     skins/grunge.js only fills in the date, Home's data block and the like: no requests, no motion) */
  { id:'grunge',    name:'Cyberpunk', both:true, ic:'accent', is:'icons', css:'grunge', js:'grunge', font:'family=Anton&family=Big+Shoulders+Stencil:wght@500;700&family=Sofia+Sans+Semi+Condensed:wght@400..800' },
  /* Thermal Scan: the site down an infrared camera, a palette rail at the left and panels tracked with a temperature each (skins/thermal.css);
     skins/thermal.js adds the hotspot that follows the pointer and warms what it rests on. */
  { id:'thermal',   name:'Thermal Scan', mod:true, both:false, ic:'accent', is:'icons', css:'thermal', js:'thermal', font:'family=Archivo+Black&family=DM+Mono:wght@400;500' },
  /* Liminal: almost right. Home is a building you walk round, with a door for every page and a long way to go past them; the other pages are empty
     rooms (skins/liminal.css). skins/liminal.js draws it and lets you walk; skins/liminal-map.js is the building, made by tools/liminal/world.py. */
  { id:'liminal',   name:'Liminal', mod:true, both:true, ic:'tile', is:'icons', css:'liminal', js:'liminal', font:'family=Averia+Sans+Libre:wght@400;700&family=Averia+Serif+Libre:wght@400;700' },
  /* Corporate Grunge: a double-page advert from a 1996 magazine: rust, burnt orange photos, words hacked out on black strips, in a font of its own that
     swaps faces letter by letter (skins/corp.css, tools/corp/). skins/corp.js varies the jump cuts Home's adverts play when pointed at. */
  { id:'corp',      name:'Corporate Grunge', mod:true, both:true, ic:'accent', is:'icons', css:'corp', js:'corp', font:'family=Archivo+Narrow:ital,wght@0,400..700;1,400..700&family=Special+Elite' },
  /* Teletext: eight colours, double-height headings and block pictures in the lettering of a real set (Bedstead, public domain; tools/teletext/).
     Home's tiles are pages P101 to P109, and you key in a number to reach one (skins/teletext.js); every other page wears its own number. */
  { id:'teletext',  name:'Teletext', mod:true, both:false, ic:'accent', is:'icons', css:'teletext', js:'teletext' },
  /* Cassette Futurism: a real television, tape player and cassettes, photographed (tools/cassette/photos.py says whose). Home's tiles are the tapes:
     pressing one loads it and the page opens (skins/cassette.js). Its fonts are in skins/fonts. */
  { id:'cassette',  name:'Cassette Futurism', mod:true, both:true, ic:'accent', is:'icons', css:'cassette', js:'cassette' },
  /* Doodle: white paper and one black marker, no colour at all; dark mode is white on black. Every box and picture is drawn by tools/doodle/gen.py.
     "Draw" in the corner lets you add to it, on this device only (skins/doodle.js). */
  { id:'doodle',    name:'Doodle', mod:true, both:true, ic:'accent', is:'icons', css:'doodle', js:'doodle' },
  /* Cities Collection: a digital postcard of one city each, all drawn by skins/cities.css (html[data-city]).
     city: its time zone, the locale its clock speaks, and its name as the city writes it. */
  { id:'sydney',    name:'Sydney',    both:true, ic:'accent', is:'icons', css:'cities', js:'cities', font:'family=Unbounded:wght@600;800',
    city:{ tz:'Australia/Sydney', locale:'en-AU', local:'Sydney' } },
  { id:'tokyo',     name:'Tokyo',     both:true, ic:'accent', is:'icons', css:'cities', js:'cities', font:'family=Shippori+Mincho+B1:wght@600;800',
    city:{ tz:'Asia/Tokyo', locale:'ja-JP', local:'東京' } },
  { id:'hongkong',  name:'Hong Kong', both:true, ic:'accent', is:'icons', css:'cities', js:'cities', font:'family=Noto+Serif+TC:wght@700;900',
    city:{ tz:'Asia/Hong_Kong', locale:'zh-HK', local:'香港' } },
  { id:'chongqing', name:'Chongqing', both:true, ic:'accent', is:'icons', css:'cities', js:'cities', font:'family=Ma+Shan+Zheng',
    city:{ tz:'Asia/Shanghai', locale:'zh-CN', local:'重庆' } },
  { id:'losangeles', name:'Los Angeles', both:true, ic:'accent', is:'icons', css:'cities', js:'cities', font:'family=Overpass:wght@600;800;900',
    city:{ tz:'America/Los_Angeles', locale:'en-US', local:'Los Angeles' } },
  { id:'edinburgh', name:'Edinburgh', both:true, ic:'accent', is:'icons', css:'cities', js:'cities', font:'family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600;1,700',
    city:{ tz:'Europe/London', locale:'en-GB', local:'Edinburgh' } },
  { id:'custom',    name:'Custom',    both:false, custom:true },
  /* a secret: type "saul" in any box (below). Not in the picker. */
  { id:'saul',      name:'Better Call Saul', both:false, secret:true, ic:'tile', is:'icons', css:'saul', font:'family=Anton&family=Kanit:ital,wght@1,500;1,700;1,800&family=Yellowtail' },
  /* another, asked for by Ed himself (the owner, 24 November 2026): switch the timetable to his and the site becomes
     EDinburgh, the Edinburgh postcard with his photo stretched over every page and nothing else changed. The photo is not
     in the repo (which is public): the server gives it to signed-in people only (/api/leaderboard?edphoto=1, from the
     ED_PHOTO environment variable). Picking any theme leaves it. */
  { id:'ed',        name:'EDinburgh', both:true, secret:true, ic:'accent', is:'icons', css:'cities', js:'cities', font:'family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600;1,700',
    city:{ tz:'Europe/London', locale:'en-GB', local:'EDinburgh' }, cityAs:'edinburgh', back:'It goes when the timetable shows someone else, or pick a theme.' },
  /* the originals */
  { id:'o-paper',     name:'Notebook',  legacy:true, both:true,  ic:'tile', is:'icons', css:'legacy', font:'family=Caveat:wght@500;700&family=Patrick+Hand' },
  { id:'o-swiss',     name:'Swiss',     legacy:true, both:true,  ic:'tile', is:'icons', css:'legacy' },
  { id:'o-brutal',    name:'Brutal',    legacy:true, both:true,  ic:'tile', is:'icons', css:'legacy' },
  { id:'o-scifi',     name:'Sci-fi',    legacy:true, both:false, ic:'tile', is:'icons', css:'legacy' },
  { id:'o-terminal',  name:'Terminal',  legacy:true, both:false, ic:'tile', is:'icons', css:'legacy' },
  { id:'o-blueprint', name:'Blueprint', legacy:true, both:false, ic:'tile', is:'icons', css:'legacy' },
  { id:'newsprint',   name:'Newsprint', legacy:true, both:true,  ic:'tile', is:'icons', css:'legacy' },
  { id:'retro',       name:'Retro',     legacy:true, both:true,  ic:'tile', is:'icons', css:'legacy' }
].filter(s => !HIDDEN_SKINS.includes(s.id));
const SKIN_IDS = SKINS.map(s => s.id);

/* Preview (the Theme finder, themes.html): a page opened in the finder's frame with ?ttpreview=<id>
   (and &ttpmode=light|dark) shows that theme and saves nothing: readState() answers with it, settings
   don't sync from or to the account, and no notes pop up. The finder can switch it without reloading
   (a message: { ttpreview, mode }). Only inside a frame, so a link with it does nothing on its own. */
const PREVIEW = (() => { try {
  if (window.top === window) return null;
  const q = new URLSearchParams(location.search), id = q.get('ttpreview'), m = q.get('ttpmode');
  if (!id || SKIN_IDS.indexOf(id) === -1) return null;
  return { skin:id, mode: m === 'dark' || m === 'light' ? m : null };
} catch { return null; } })();

/* The picker's thumbnails: each theme as a miniature of itself, the same
   little page every time (a bar across the top, three tiles under it) drawn
   the way that theme draws it. SVG, 120 by 46, made here so they cost no
   requests. (Type in them is the device's own; a data-URI can't use a web font.) */
const THUMBS = (() => {
  const bar = (a, extra) => '<rect x="8" y="6" width="104" height="12" ' + a + '/>' + (extra || '');
  const tiles = (a, f) => [8, 44, 80].map((x, i) => '<rect x="' + x + '" y="23" width="32" height="17" ' + (f ? f(i) : a) + '/>').join('');
  return {
    plain: ['#ffffff', bar('rx="3" fill="#fff" stroke="#dcdce0"') + '<circle cx="15" cy="12" r="2.2" fill="#4f4fd0"/><rect x="21" y="10.5" width="30" height="3" rx="1.5" fill="#18181b"/>' + tiles('rx="3" fill="#fff" stroke="#dcdce0"')],
    classic: ['#e3e9f1', bar('rx="5" fill="#fff" fill-opacity=".8"') + '<rect x="14" y="10.5" width="34" height="3" rx="1.5" fill="#1d1d1f"/>' +
      tiles('', i => 'rx="5" fill="#fff" fill-opacity=".8" stroke="' + ['#ff9f0a', '#0a84ff', '#30d158'][i] + '" stroke-width="1.6"')],
    glass: ['#0d1220', '<defs><filter id="b"><feGaussianBlur stdDeviation="9"/></filter></defs><g filter="url(#b)"><circle cx="22" cy="6" r="20" fill="#7a5aff"/><circle cx="96" cy="14" r="20" fill="#00becc"/><circle cx="60" cy="48" r="18" fill="#ff50a0"/></g>' +
      bar('rx="6" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-opacity=".4"') + tiles('rx="6" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-opacity=".4"')],
    apple: ['#f5f5f7', '<rect x="34" y="5" width="52" height="8" rx="4" fill="#787880" fill-opacity=".14"/><circle cx="40" cy="9" r="1.8" fill="none" stroke="#86868b" stroke-width=".8"/>' +
      [8, 44, 80].map((x, i) => '<rect x="' + x + '" y="19" width="32" height="23" rx="5" fill="#fff"/><path d="M' + (x + 5) + ' 25h6" stroke="' + ['#0071e3', '#34c759', '#ff8d28'][i] + '" stroke-width="2.4" stroke-linecap="round"/><rect x="' + (x + 5) + '" y="34" width="14" height="2.4" rx="1.2" fill="#1d1d1f"/>').join('')],
    /* Vaporwave: a pastel sky, the sun, a chequered floor running to the horizon, one Windows 95 window (the pink-to-cyan title
       bar, a heading with its colours apart, a button, a sunk field) and the taskbar. (Its drawing before the theme was reworked,
       a dark sky and a banded sun, went when the rework was released, 2026-11-23.) */
    vapor: ['#cdbdf3', '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86e0f6"/><stop offset=".58" stop-color="#cdbdf3"/><stop offset="1" stop-color="#ffbedc"/></linearGradient>' +
      '<linearGradient id="t" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff71ce"/><stop offset=".52" stop-color="#b967ff"/><stop offset="1" stop-color="#01cdfe"/></linearGradient>' +
      '<linearGradient id="u" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffa6cb"/><stop offset="1" stop-color="#ff5c9c"/></linearGradient></defs>' +
      '<rect width="120" height="27" fill="url(#s)"/><circle cx="22" cy="19" r="11.5" fill="url(#u)"/><rect y="27" width="120" height="19" fill="#f4f0fa"/><path fill="#2a2540" d="' +
      (() => { const Y = [27, 28.3, 30.2, 33, 37.2, 43.6, 53], X = (k, y) => (60 + k * 17 * (y - 27) / 19).toFixed(1); let d = '';
        for (let r = 0; r < Y.length - 1; r++) for (let k = -8; k < 8; k++) if ((r + k) & 1) d += 'M' + X(k, Y[r]) + ' ' + Y[r] + 'L' + X(k + 1, Y[r]) + ' ' + Y[r] + 'L' + X(k + 1, Y[r + 1]) + ' ' + Y[r + 1] + 'L' + X(k, Y[r + 1]) + ' ' + Y[r + 1] + 'Z';
        return d; })() + '"/><rect y="26.4" width="120" height="2.2" fill="#ffbedc" fill-opacity=".8"/>' +
      '<rect x="44" y="5" width="66" height="29" fill="#e9e4f6"/><path d="M44.4 34V5.4H110" fill="none" stroke="#fff" stroke-width=".8"/><path d="M109.6 5V33.6H44" fill="none" stroke="#372d5e" stroke-width=".8"/>' +
      '<rect x="45.6" y="6.6" width="62.8" height="5" fill="url(#t)"/><g fill="#efe6ff">' + [96, 100, 104].map(x => '<rect x="' + x + '" y="7.4" width="3.2" height="3.4"/>').join('') + '</g>' +
      '<rect x="49.2" y="15.6" width="26" height="3.2" fill="#01cdfe" fill-opacity=".8"/><rect x="47.6" y="15.6" width="26" height="3.2" fill="#ff71ce" fill-opacity=".8"/><rect x="48.4" y="15.6" width="26" height="3.2" fill="#1f163d"/>' +
      '<rect x="48.4" y="23" width="17" height="7.4" fill="#dcd6ec"/><path d="M48.7 30.4V23.3H65.4" fill="none" stroke="#fff" stroke-width=".6"/><path d="M65.1 23V30.1H48.4" fill="none" stroke="#372d5e" stroke-width=".6"/>' +
      '<rect x="68.4" y="23" width="37" height="7.4" fill="#fff"/><path d="M68.7 30.4V23.3H105.4" fill="none" stroke="#372d5e" stroke-width=".6"/>' +
      '<rect y="40" width="120" height="6" fill="#dcd6ec"/><rect y="40" width="120" height=".6" fill="#fff"/><rect x="1.6" y="41.4" width="11" height="3.6" fill="#dcd6ec" stroke="#372d5e" stroke-width=".4"/><rect x="3.2" y="42.4" width="2" height="1.6" fill="#b967ff"/>' +
      '<rect x="15" y="41.4" width="15" height="3.6" fill="#f4f0fa" stroke="#372d5e" stroke-width=".4"/><rect x="32" y="41.4" width="15" height="3.6" fill="#dcd6ec" stroke="#9f96c4" stroke-width=".4"/><rect x="106" y="41.4" width="12.4" height="3.6" fill="#dcd6ec" stroke="#9f96c4" stroke-width=".4"/>'],
    editorial: ['#f4f0e8', '<rect x="8" y="6" width="104" height="2.4" fill="#1a1814"/><text x="8" y="31" font-family="Georgia,\'Times New Roman\',serif" font-size="24" letter-spacing="-1" fill="#1a1814">Aa</text>' +
      '<rect x="46" y="14" width="66" height=".8" fill="#1a1814"/>' + [20, 27, 34].map((y, i) => '<rect x="46" y="' + y + '" width="' + [44, 52, 36][i] + '" height="2.6" fill="#1a1814"/><rect x="46" y="' + (y + 4.2) + '" width="66" height=".5" fill="#b9b0a2"/>').join('') +
      '<rect x="8" y="38" width="12" height="1.6" fill="#b5432a"/>'],
    swiss: ['#ffffff', [0, 1, 2, 3, 4, 5].map(i => '<rect x="' + (8 + i * 18) + '" y="0" width="14" height="46" fill="#e8112d" fill-opacity=".07"/>').join('') + '<rect x="8" y="5" width="104" height="4" fill="#000"/>' +
      '<rect x="8" y="13" width="6" height="6" fill="#e8112d"/><rect x="44" y="13" width="56" height="6" fill="#000"/>' +
      '<g fill="#fff" stroke="#000" stroke-width=".8"><rect x="44" y="24" width="22.6" height="16"/><rect x="66.6" y="24" width="22.6" height="16"/></g><rect x="89.2" y="24" width="22.8" height="16" fill="#e8112d"/>'],
    maximal: ['#fbf4e4', [['#14121a', 0], ['#fbf4e4', 11.5], ['#f5419e', 23], ['#2b6fd0', 34.5]].map(b => '<rect y="' + b[1] + '" width="120" height="11.5" fill="' + b[0] + '"/>').join('') +
      '<g font-family="\'Arial Black\',Impact,sans-serif" font-size="11" font-weight="900" letter-spacing="-.4"><text x="-6" y="9.6" fill="#fbf4e4">MSCUNOFFICIAL +++ MSC</text><text x="-30" y="21.1" fill="#14121a">UNOFFICIAL +++ MSCUNOF</text>' +
      '<text x="-14" y="32.6" fill="#14121a">OFFICIAL +++ MSCUNOFFI</text><text x="-40" y="44.1" fill="#fbf4e4">CUNOFFICIAL +++ MSCUNO</text></g>' +
      '<rect x="33" y="13" width="62" height="24" fill="#f6bd1e"/><rect x="29" y="9" width="62" height="24" fill="#fbf4e4" stroke="#14121a" stroke-width="1.4"/><rect x="34" y="14" width="34" height="5" fill="#14121a"/><rect x="34" y="23" width="20" height="5" fill="#f5419e"/>'],
    scifi: ['#08090b', '<rect width="9" height="46" fill="#d4ff00"/><g stroke="#e9ebe5" stroke-opacity=".3" fill="none" stroke-width=".6"><circle cx="100" cy="24" r="15"/><ellipse cx="100" cy="24" rx="21" ry="7" transform="rotate(-18 100 24)"/><path d="M88 15 100 9 112 15 112 33 100 39 88 33ZM88 15 112 33M112 15 88 33M100 9V39"/></g>' +
      '<path d="M16 6H74L80 12V19H16Z" fill="#101216" stroke="#2a2e36"/><path d="M16 6h9l-2.4 4.4H16Z" fill="#d4ff00"/><rect x="29" y="12.6" width="30" height="3" fill="#e9ebe5"/>' +
      [16, 40, 64].map(x => '<path d="M' + x + ' 24h14l5 5v11h-19Z" fill="#101216" stroke="#2a2e36"/><path d="M' + (x + 2.5) + ' 29.5v-3h3M' + (x + 16.5) + ' 34.5v3h-3" stroke="#d4ff00" fill="none" stroke-width=".8"/>').join('')],
    terminal: ['#05080a', '<rect x="6.5" y="5.5" width="107" height="35" fill="none" stroke="#1f7a4b" stroke-width="1"/><rect x="9" y="8" width="102" height="30" fill="none" stroke="#1f7a4b" stroke-width="1"/>' +
      '<text x="15" y="21" font-family="Consolas,Menlo,\'Courier New\',monospace" font-size="9.5" font-weight="700" fill="#39ff9e">&gt; msc --home</text><text x="15" y="32" font-family="Consolas,Menlo,\'Courier New\',monospace" font-size="9.5" fill="#5fae87">ready</text>' +
      '<rect x="46" y="25" width="5.5" height="8.5" fill="#39ff9e"/><g fill="#000" fill-opacity=".28">' + [3, 9, 15, 21, 27, 33, 39, 45].map(y => '<rect y="' + y + '" width="120" height="1.4"/>').join('') + '</g>'],
    dorfic: ['#ffb052', '<defs><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2d8"/><stop offset=".55" stop-color="#ffc072"/><stop offset="1" stop-color="#ff8a1f"/></linearGradient><linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc884"/><stop offset="1" stop-color="#ec5600"/></linearGradient></defs><rect width="120" height="46" fill="url(#k)"/><g fill="#fff" fill-opacity=".42"><path d="M106 2L96.6 91.5L84.2 89.3Z"/><path d="M106 2L63.7 81.5L53.1 74.8Z"/><path d="M106 2L37.1 59.9L29.7 49.7Z"/><path d="M106 2L20.4 29.8L17.4 17.6Z"/><path d="M106 2L16.2 -4.3L18.0 -16.7Z"/></g><circle cx="106" cy="2" r="16" fill="#fff" fill-opacity=".45"/><circle cx="106" cy="2" r="8" fill="#fff"/><rect x="8" y="6" width="104" height="12" rx="6" fill="#fff" stroke="url(#r)" stroke-width="2.4"/><rect x="15" y="10.5" width="30" height="3" rx="1.5" fill="#f26a00"/><rect x="62" y="8.6" width="38" height="6.8" rx="3.4" fill="#ffcf9a"/><rect x="8" y="23" width="32" height="17" rx="6" fill="#fff" stroke="url(#r)" stroke-width="2.4"/><rect x="44" y="23" width="32" height="17" rx="6" fill="#fff" stroke="url(#r)" stroke-width="2.4"/><rect x="80" y="23" width="32" height="17" rx="6" fill="#fff" stroke="url(#r)" stroke-width="2.4"/><circle cx="17" cy="31.5" r="4.6" fill="#e8414e"/><ellipse cx="17" cy="29.7" rx="2.8" ry="1.6" fill="#fff" fill-opacity=".8"/><circle cx="53" cy="31.5" r="4.6" fill="#ff8a1a"/><ellipse cx="53" cy="29.7" rx="2.8" ry="1.6" fill="#fff" fill-opacity=".8"/><circle cx="89" cy="31.5" r="4.6" fill="#14b4cf"/><ellipse cx="89" cy="29.7" rx="2.8" ry="1.6" fill="#fff" fill-opacity=".8"/>'],
    bauhaus: ['#ece6d8', '<path d="M0 0V11.5H11.5Z" fill="#f2b619"/><path d="M11.5 0A5.75 5.75 0 0 0 23 0ZM11.5 11.5A5.75 5.75 0 0 1 23 11.5Z" fill="#1f4e9e"/><rect y="11.5" width="11.5" height="11.5" fill="#171614"/><path d="M0 11.5H11.5A11.5 11.5 0 0 1 0 23Z" fill="#faf7f0"/><path d="M11.5 11.5H23V23Z" fill="#d63a2a"/><path d="M23 23A23 23 0 0 0 0 46H23Z" fill="#1f4e9e"/><path d="M11.5 34.5A5.75 5.75 0 0 1 11.5 46Z" fill="#f2b619"/><rect x="30" y="6" width="84" height="12" fill="#faf7f0"/><rect x="30" y="6" width="2.4" height="12" fill="#171614"/><path d="M35.4 14 37.2 10.8 39 14Z" fill="#f2b619"/><rect x="39.8" y="10.8" width="3.2" height="3.2" fill="#d63a2a"/><circle cx="45.4" cy="12.4" r="1.6" fill="#1f4e9e"/><rect x="48.6" y="11" width="16" height="2.8" fill="#171614"/><rect x="80" y="8" width="31" height="8" fill="#f2b619"/><rect x="30" y="23" width="25.2" height="17" fill="#faf7f0"/><rect x="33" y="36.2" width="11" height="1.3" fill="#171614"/><rect x="59.4" y="23" width="25.2" height="17" fill="#faf7f0"/><rect x="62.4" y="36.2" width="11" height="1.3" fill="#171614"/><rect x="88.8" y="23" width="25.2" height="17" fill="#faf7f0"/><rect x="91.8" y="36.2" width="11" height="1.3" fill="#171614"/><path d="M33 33.4 36.8 26.6 40.6 33.4Z" fill="#f2b619"/><rect x="62.4" y="26.6" width="6.8" height="6.8" fill="#d63a2a"/><circle cx="95.2" cy="30" r="3.5" fill="#1f4e9e"/>'],
    decon: ['#c8c5bf', '<path d="M64 46L120 14V18L70 46Z" fill="#d3261a"/><path d="M0 30L120 22M30 46L58 0" stroke="#1a1a1a" stroke-width=".4"/>' +
      '<path d="M11 3.4L114 1.8L115 19.4L12 21Z" fill="none" stroke="#d3261a" stroke-width=".9"/>' +
      '<path d="M8 8H106L112 11V20H12L8 16.5Z" fill="#f1f0ec" stroke="#1a1a1a" stroke-width=".7"/>' +
      '<rect x="5" y="4.6" width="20" height="8.6" fill="#111"/><rect x="9" y="7.6" width="16" height="2.8" fill="#f1f0ec"/><rect x="25" y="7.6" width="11" height="2.8" fill="#111"/>' +
      '<path d="M24.6 3.6L26.4 3.8L25.6 14.4L23.8 14.2Z" fill="#d3261a"/>' +
      '<path d="M9.4 26.6L41.2 25.2L40.6 42L8.6 41.2Z" fill="none" stroke="#1a1a1a" stroke-width=".5"/>' +
      '<path d="M8 24.6H36.4L39.6 27.4V39.6H8Z" fill="#f1f0ec" stroke="#1a1a1a" stroke-width=".7"/>' +
      '<rect x="11.4" y="27.8" width="4.6" height="4.6" fill="none" stroke="#d3261a" stroke-width="1"/><rect x="5.6" y="34.6" width="17" height="3" fill="#111"/>' +
      '<path d="M43.4 24.2L75.4 26.4L76.6 41.6L44.6 40.6Z" fill="none" stroke="#1a1a1a" stroke-width=".5"/>' +
      '<path d="M45.6 25.4L77 25.8L76.8 36.2L72.6 40.6L45.4 40.2Z" fill="#f1f0ec" stroke="#1a1a1a" stroke-width=".7"/>' +
      '<rect x="49" y="28.6" width="4.6" height="4.6" fill="none" stroke="#d3261a" stroke-width="1"/><rect x="49" y="35.4" width="17" height="1.3" fill="#111"/>' +
      '<path d="M80.4 27L112.6 25L111.4 42.2L79.6 41Z" fill="none" stroke="#d3261a" stroke-width=".7"/>' +
      '<path d="M82.6 24.4L111.4 25.4L111 39.6L80.2 39.2Z" fill="#f1f0ec" stroke="#1a1a1a" stroke-width=".7"/>' +
      '<rect x="85" y="27.8" width="4.6" height="4.6" fill="none" stroke="#d3261a" stroke-width="1"/><rect x="85" y="35" width="2" height="1.8" fill="#111"/><rect x="88.4" y="35" width="2" height="1.8" fill="#111"/><rect x="91.8" y="35" width="2" height="1.8" fill="#111"/><rect x="95.2" y="35" width="2" height="1.8" fill="#111"/>'],
    surreal: ['#c9d6e2', '<defs><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f9fd0"/><stop offset=".55" stop-color="#d9e4ee"/>' +
      '<stop offset=".56" stop-color="#b9c4cf"/><stop offset="1" stop-color="#e9eef3"/></linearGradient><radialGradient id="o" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/>' +
      '<stop offset=".35" stop-color="#9fb6cc"/><stop offset=".52" stop-color="#e4ecf3"/><stop offset=".56" stop-color="#5d6672"/><stop offset="1" stop-color="#2c333c"/></radialGradient></defs>' +
      '<rect width="120" height="46" fill="url(#k)"/><circle cx="92" cy="15" r="9" fill="url(#o)"/><circle cx="92" cy="38" r="9" fill="url(#o)" opacity=".35" transform="matrix(1 0 0 -1 0 76)"/>' +
      '<g fill="#fff">' + [[4, 3], [7, 3], [13, 3], [16, 3], [22, 3], [4, 6], [10, 6], [13, 6], [19, 6], [22, 6]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r=".9"/>').join('') + '</g>' +
      '<rect x="14" y="12" width="56" height="10" fill="#fafaf8" fill-opacity=".8"/><rect x="18" y="15.8" width="26" height="2.4" fill="#2a3138"/>' +
      '<rect x="14" y="27" width="26" height="13" fill="#fafaf8" fill-opacity=".74"/><rect x="44" y="27" width="26" height="13" fill="#fafaf8" fill-opacity=".74"/>' +
      '<path d="M16 41H38M46 41H68" stroke="#24303c" stroke-opacity=".18" stroke-width="2"/>'],
    custom: ['#7ee8fa', '<defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5f6d"/><stop offset=".35" stop-color="#ffc371"/><stop offset=".68" stop-color="#7ee8fa"/><stop offset="1" stop-color="#a06cd5"/></linearGradient></defs><rect width="120" height="46" fill="url(#r)"/>' +
      '<g stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M34 13h52M34 23h52M34 33h52"/></g><g fill="#fff" stroke="#14121a" stroke-opacity=".35"><circle cx="50" cy="13" r="4.2"/><circle cx="74" cy="23" r="4.2"/><circle cx="42" cy="33" r="4.2"/></g>']
  };
})();
SKINS.forEach(s => {
  const t = THUMBS[s.id];
  /* (single quotes round the address, and none inside it: this goes into a style="…" attribute) */
  s.swatch = t ? "url('data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 46" preserveAspectRatio="xMidYMid slice"><rect width="120" height="46" fill="' + t[0] + '"/>' + t[1] + '</svg>').replace(/'/g, '%27') + "') center/cover no-repeat" : 'var(--panel-2)';
});
/* the Cities Collection's pictures are their photos printed the way the theme prints them (skins/cities.css): a fine
   halftone over the photo in the city's two inks (the photo in greys, multiplied by the scale colour, screened with
   the dark ink). [dark ink, scale colour] for each, the day pair from cities.css. The blend rides along in the same
   style attribute as the background (every place that draws a swatch writes style="background:…"). */
const CITY_DUO = { sydney:['#0b5560', '#f5ecdd'], tokyo:['#28262c', '#ec3518'], hongkong:['#1c2654', '#f6a792'], chongqing:['#351a18', '#f09e56'], losangeles:['#1d3a8a', '#ff9f2c'], edinburgh:['#13372d', '#edc971'] };
SKINS.filter(s => s.city).forEach(s => {
  const d = CITY_DUO[s.id] || ['#222222', '#dddddd'];
  s.swatch = 'radial-gradient(circle,rgba(0,0,0,.3) 0 .55px,transparent 1px) 0 0/3px 3px,linear-gradient(' + d[0] + ',' + d[0] + '),linear-gradient(' + d[1] + ',' + d[1] + '),' +
    "linear-gradient(#000,#000),url('/images/city/" + s.id + "-t.webp') center/cover no-repeat " + d[0] + ';background-blend-mode:normal,screen,multiply,saturation,normal';
});
/* Better Call Saul's card: the spinning Saul himself */
/* the themes whose cards are small pictures: one signature object each, made from the theme's own artwork or a close-up of it
   (tools/cards/cards.html; the owner, 13 December 2026). Each with the colour behind it while it loads. */
const CARDS = { grunge:'#0c0b0a', vector:'#e4e0d6', acid:'#c4b3f7', xp:'#3a7fe0', coquette:'#fbe4e8', brutal:'#ffe83d', softclub:'#4f8a8b', deco:'#0d1013', destijl:'#fff',
  blueprint:'#0b2c52', studio:'#fff', paper:'#f3eee0', skeuo:'#c69c63', aero:'#3fb9dc', eco:'#4a92e0', y2k:'#eef5fb', synth:'#a3128f',
  thermal:'#07101f', liminal:'#b9ae92', corp:'#c06a1c', teletext:'#000', cassette:'#b98f4f', doodle:'#fff' };
for (const id in CARDS){ const s = SKINS.find(s => s.id === id); if (s) s.swatch = "url('/images/th/card-" + id + ".webp') center/cover no-repeat " + CARDS[id]; }
SKINS.find(s => s.id === 'saul').swatch = "url('/images/th/saul.gif') center/cover no-repeat #000;image-rendering:pixelated";
SKINS.find(s => s.id === 'plain').border = '#e5e5e8'; (SKINS.find(s => s.id === 'destijl') || {}).border = '#111'; (SKINS.find(s => s.id === 'coquette') || {}).border = '#ecd2d8'; SKINS.find(s => s.id === 'swiss').border = '#111'; SKINS.find(s => s.id === 'editorial').border = '#d6cdbf'; SKINS.find(s => s.id === 'studio').border = '#e2ddd6'; (SKINS.find(s => s.id === 'apple') || {}).border = '#d2d2d7';

/* kept for older callers; the picker shows every theme now */
const QUICK_SKINS = SKINS.filter(s => !s.legacy && !s.secret && !s.mod).map(s => s.id);

/* which page this is, for the themes that give each page its own look
   (html[data-pg]): timetable, home, games, calendar, free, revision, … */
const PG = (() => {
  let f = location.pathname.split('/').pop().replace(/\.html$/, '');
  if (!f || f === 'index' || f === 'index2') f = 'timetable';
  if (f === 'poll') f = 'home';
  return f;
})();

/* NSW public school terms (Eastern division): the students' first and last days, the same dates as the
   timetable's table (index.html TERMS) and the poll's (api/_poll.js TERMS). Add the next year's once the
   Department publishes them. schoolBreak(date): the holidays that day falls in, named after the term just
   ended ({ name, back: the first day back, summer }), or null in term (weekends too) or past the table. */
const TERM_DAYS = [
  ['2026-02-02','2026-04-02'], ['2026-04-22','2026-07-03'], ['2026-07-21','2026-09-25'], ['2026-10-13','2026-12-17'],
  ['2027-02-03','2027-04-09'], ['2027-04-29','2027-07-02'], ['2027-07-20','2027-09-24'], ['2027-10-11','2027-12-17']
];
const BREAK_NAMES = ['Autumn holidays', 'Winter holidays', 'Spring holidays', 'Summer holidays'];
function schoolBreak(d){
  d = d || new Date();
  const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  for (let i = 0; i < TERM_DAYS.length - 1; i++){
    const [a, b] = TERM_DAYS[i], n = TERM_DAYS[i + 1][0];
    if (day >= a && day <= b) return null;
    if (day > b && day < n){ const [y, m, dd] = n.split('-').map(Number); return { name:BREAK_NAMES[i % 4], back:new Date(y, m - 1, dd), summer:i % 4 === 3 }; }
  }
  return null;
}

const CUSTOM_FONTS = ['DM Sans','Space Grotesk','JetBrains Mono','Space Mono',
                      'Instrument Serif','Caveat','Patrick Hand','Archivo Black'];
const CUSTOM_DEFAULTS = { bg:'#f2f4f8', panel:'#ffffff', text:'#16181d',
                          accent:'#6d4aff', line:'#d9dde5',
                          radius:12, tint:22, font:'DM Sans',
                          glass:false, backdrop:'solid', shadow:'soft',
                          border:1, accent2:'#00c2c7',
                          /* the Clouds backdrop: four colours, how strong, how big, moving or not */
                          cloud1:'#7a5cff', cloud2:'#00c2dc', cloud3:'#ff4fa3', cloud4:'#3a52f2',
                          cloudStrength:55, cloudSize:100, cloudAnim:false,
                          /* the theme's icons (Display can still override them) */
                          iconColour:'tile', iconStyle:'icons' };

const CUSTOM_VARS = ['--bg','--bg-img','--panel','--panel-2','--line','--text','--muted',
                     '--accent','--accent-ink','--card-radius','--radius','--tint',
                     '--card-border','--card-accent','--shadow','--shadow-hi',
                     '--font-ui','--font-display','--font-num','--display-tt','--display-ls'];

/* black or white text on top of a chosen accent */
function inkFor(hex){
  const h = String(hex).replace('#','');
  if (h.length !== 6) return '#fff';
  const v = [0,2,4].map(i => parseInt(h.slice(i,i+2),16)/255)
                   .map(c => c <= 0.03928 ? c/12.92 : Math.pow((c+0.055)/1.055,2.4));
  return (0.2126*v[0] + 0.7152*v[1] + 0.0722*v[2]) > 0.42 ? '#000' : '#fff';
}

/* Themes still being made (mod: true) are for moderators only: for anyone else a saved one reads as
   Plain (the choice itself is left as it is). Whether you're a moderator is the server's answer (isMod),
   remembered on this device by whichever page asked last (msc.ismod: not a tt. key, so it doesn't sync);
   setMod() is how a page passes the answer in, and it repaints if that changes what you'd see. */
const MOD_SKINS = new Set(SKINS.filter(s => s.mod).map(s => s.id));
const isModHere = () => { try { return localStorage.getItem('msc.ismod') === '1'; } catch { return false; } };
function setMod(on){
  const was = isModHere();
  try { if (on) localStorage.setItem('msc.ismod', '1'); else localStorage.removeItem('msc.ismod'); } catch {}
  if (was !== !!on && MOD_SKINS.has(get(LS.skin, 'plain'))){
    apply();
    try { dispatchEvent(new CustomEvent('tt:skin')); } catch {}       // a page that keeps its own copy of the look follows
  }
}
/* tt.mode: light, dark or auto (as the device is, and followed while the page is open), which is what it is until it's chosen */
const darkDevice = matchMedia('(prefers-color-scheme: dark)');
const modeSet = () => { const m = get(LS.mode, 'auto'); return m === 'dark' || m === 'light' ? m : 'auto'; };
if (darkDevice.addEventListener) darkDevice.addEventListener('change', () => {
  if (modeSet() !== 'auto' || (PREVIEW && PREVIEW.mode) || window.TT_NOSKIN) return;
  apply(); try { dispatchEvent(new CustomEvent('tt:skin')); } catch {}       // a page that keeps its own copy of the look follows
});
function readState(){
  /* a page in its own fixed look (the mahjong beta table sets window.TT_NOSKIN) takes none of the theme's
     settings: plain, dark, no zen, no custom colours, normal size and contrast. Reduced motion still holds. */
  if (window.TT_NOSKIN) return { skin: 'plain', mode: 'dark', zen: false, custom: Object.assign({}, CUSTOM_DEFAULTS), textScale: 1, zoom: 1,
    contrast: 'normal', motion: get(LS.motion, 'normal'), view: get(LS.view, 'compact'), outline: true, header: get(LS.header, 'unified') };
  let skin = PREVIEW ? PREVIEW.skin : get(LS.skin, 'plain');
  if (SKIN_IDS.indexOf(skin) === -1) skin = 'plain';
  else if (!PREVIEW && MOD_SKINS.has(skin) && !isModHere()) skin = 'plain';
  return {
    skin,
    mode: PREVIEW && PREVIEW.mode ? PREVIEW.mode : modeSet() !== 'auto' ? modeSet() : darkDevice.matches ? 'dark' : 'light',
    zen: get(LS.zen, false),
    custom: Object.assign({}, CUSTOM_DEFAULTS, get(LS.custom, {})),
    textScale: get(LS.textScale, 1),
    zoom: get(LS.zoom, 1),
    contrast: get(LS.contrast, 'normal'),
    motion: get(LS.motion, 'normal'),
    view: get(LS.view, 'compact'),
    outline: get(LS.outline, true),
    header: get(LS.header, 'unified')
  };
}

/* ── Glass: the colour behind everything ─────────────────────────────
   Four fields of fractal noise (SVG feTurbulence), one per colour, each showing
   only where it peaks, softened, drawn small (480×300) and stretched over the
   window on two fixed layers (theme.css). Low frequency, so each cloud is
   bigger than the screen and runs off its edges: no centres or outlines to
   spot. Seeded at random once per page open, so it's never quite the same. */
const GLASS = {
  dark:  [[.47, .35, 1, 3.4], [0, .74, .86, 3.2], [1, .31, .63, 3.0], [.22, .32, .96, 2.6]],
  light: [[.49, .36, 1, 3.4], [0, .77, .91, 3.2], [1, .38, .66, 3.0], [.35, .45, 1, 2.6]]
};
/* however the seeds fall, never more colour than this (dark keeps its dark, so
   text and icons stay readable) */
const GLASS_CAP = { dark: .5, light: .62 };
/* The random part, chosen once per page open: each of the four colour fields
   gets its own seed and stretch. Kept for the page's life, so changing a
   custom theme's colours recolours the same clouds rather than reshuffling. */
const CLOUD_RND = Array.from({ length: 4 }, () => ({
  fx: 0.0013 + Math.random() * 0.0008, fy: 0.0013 + Math.random() * 0.0008, seed: 1 + Math.floor(Math.random() * 99998) }));
/* ...and kept for the visit: the next page draws the very same clouds (no reshuffle, no fade-in), so going
   from page to page the background doesn't change under the contents */
let cloudsKept = false, cloudT0 = Date.now();
try {
  const k = JSON.parse(sessionStorage.getItem('tt.cloudrnd') || 'null');
  if (k && k.r && k.r.length === 4 && k.r.every(r => r && r.fx > 0 && r.fy > 0 && r.seed > 0) && Date.now() - k.t0 < 6 * 3600e3 && Date.now() >= k.t0){
    k.r.forEach((r, i) => Object.assign(CLOUD_RND[i], { fx:r.fx, fy:r.fy, seed:r.seed })); cloudT0 = k.t0; cloudsKept = true; }
} catch {}
const keepClouds = () => { try { sessionStorage.setItem('tt.cloudrnd', JSON.stringify({ r:CLOUD_RND, t0:cloudT0 })); } catch {} };
const cloudMemo = {};
/* fields: four [r, g, b (0–1), k (how sharply it shows)]; cap: the most colour
   ever; thr: where a field starts to show; size: 1 normal, 2 twice as big.
   Gives the two layers' backgrounds (fields 1–2 and 3–4). */
function cloudLayers(fields, cap, thr, size){
  const key = JSON.stringify([fields, cap, thr, size]); if (cloudMemo[key]) return cloudMemo[key];
  const one = from => {
    const parts = [0, 1].map(i => {
      const [r, g, b, k] = fields[from + i], rnd = CLOUD_RND[from + i];
      return "<feTurbulence type='fractalNoise' baseFrequency='" + (rnd.fx / size).toFixed(5) + ' ' + (rnd.fy / size).toFixed(5) + "' numOctaves='2' seed='" + rnd.seed + "' result='n" + i + "'/>" +
        "<feColorMatrix in='n" + i + "' type='matrix' values='0 0 0 0 " + r.toFixed(3) + ' 0 0 0 0 ' + g.toFixed(3) + ' 0 0 0 0 ' + b.toFixed(3) + ' ' + k.toFixed(2) + ' 0 0 0 ' + (-thr * k).toFixed(2) + "' result='c" + i + "'/>";
    }).join('');
    const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='480' height='300' viewBox='0 0 480 300'><filter id='f' x='0' y='0' width='100%' height='100%'>" +
      parts + "<feMerge result='m'><feMergeNode in='c0'/><feMergeNode in='c1'/></feMerge><feGaussianBlur in='m' stdDeviation='10'/>" +
      "<feComponentTransfer><feFuncA type='table' tableValues='0 " + cap.toFixed(2) + "'/></feComponentTransfer></filter>" +
      "<rect width='100%' height='100%' filter='url(#f)'/></svg>";
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  };
  return (cloudMemo[key] = [one(0), one(2)]);
}
/* Some draws put a big cloud right in the middle, which washes out the page
   (and the point of dark mode). So before the clouds show, the page draws its
   draw small, measures how much colour lands in the middle, and rerolls (up to
   ten times) until the middle stays clear and there's still some colour about.
   The layers fade in once it's settled (theme.css, data-clouds-ready). Only
   once per page open; if the browser won't let the page read the drawing back
   (some Safari versions), the first draw is kept. */
let cloudArgs = null, cloudVet = cloudsKept ? 'done' : 'todo';
function setCloudVars(root){
  const [a, b] = cloudLayers(cloudArgs.fields, cloudArgs.cap, cloudArgs.thr, cloudArgs.size);
  root.style.setProperty('--glass-a', a); root.style.setProperty('--glass-b', b);
}
function vetClouds(root){
  if (cloudVet !== 'todo') return; cloudVet = 'busy';
  root.setAttribute('data-clouds-ready', '0');
  const load = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u.replace(/^url\("|"\)$/g, ''); });
  const W = 72, H = Math.max(20, Math.round(72 * innerHeight / Math.max(1, innerWidth)));
  const measure = async () => {
    const [a, b] = cloudLayers(cloudArgs.fields, cloudArgs.cap, cloudArgs.thr, cloudArgs.size);
    const imgs = await Promise.all([load(a), load(b)]);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), lw = W * 1.28, lh = H * 1.28, sc = Math.max(lw / 480, lh / 300);   // as the layers: 14% over each edge, cover
    imgs.forEach(im => x.drawImage(im, (W - 480 * sc) / 2, (H - 300 * sc) / 2, 480 * sc, 300 * sc));
    const d = x.getImageData(0, 0, W, H).data;
    let mid = 0, nm = 0, all = 0;
    for (let y = 0; y < H; y++) for (let i = 0; i < W; i++){
      const al = d[(y * W + i) * 4 + 3] / 255; all += al;
      if (Math.abs(i / W - .5) < .3 && Math.abs(y / H - .45) < .33){ mid += al; nm++; }
    }
    return { mid: mid / nm, all: all / (W * H), edge: (all - mid) / (W * H - nm) };
  };
  const dark = cloudArgs.dark, okMid = dark ? .12 : .2, okAll = .08;
  (async () => {
    let best = null;
    try {
      for (let t = 0; t < 10; t++){
        const m = await measure();
        const score = m.mid - (m.edge - m.mid) * .5 + (m.all < okAll ? 1 : 0);   // a clear middle, colour round the edges
        if (!best || score < best.score) best = { score, rnd: CLOUD_RND.map(r => Object.assign({}, r)) };
        if (m.mid <= okMid && m.all >= okAll && m.edge >= m.mid + .05) break;
        CLOUD_RND.forEach(r => { r.fx = 0.0013 + Math.random() * 0.0008; r.fy = 0.0013 + Math.random() * 0.0008; r.seed = 1 + Math.floor(Math.random() * 99998); });
        for (const k in cloudMemo) delete cloudMemo[k];                        // new seeds: draw afresh
      }
      best.rnd.forEach((r, i) => Object.assign(CLOUD_RND[i], r));
      for (const k in cloudMemo) delete cloudMemo[k];
      if (cloudArgs) setCloudVars(root);
    } catch { /* can't read the drawing back: keep the first */ }
    cloudVet = 'done';
    keepClouds();
    root.setAttribute('data-clouds-ready', '1');
  })();
}
const hex01 = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); const n = m ? parseInt(m[1], 16) : 0x7a5cff;
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
/* a fine grain over the clouds, light on a dark page and dark on a light one */
const cloudGrain = dark => 'url("data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='g'>" +
  "<feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 " + (dark ? '1 0 0 0 0 1 0 0 0 0 1 0 0 0 .09 0' : '.1 0 0 0 0 .1 0 0 0 0 .25 0 0 0 .07 0') +
  "'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>") + '")';

/* ── The favicon in the theme's colours ───────────────────────────────
   The pages link a fixed one (images/favicon-*.png: the MSCU square in its
   own blue, rounded). Here it's redrawn in the theme's accent with the letters
   in its accent ink (and drawn in the theme's way, FAV_STYLE), whenever the
   look changes. Browsers that don't take a favicon from a script (Safari)
   keep the fixed one. */
let favImg = null, favTimer = 0, favLast = '';
/* Each theme has its own icon: what's behind the letters (FAV: a shape, and a
   painter for it; without one, a rounded square in the theme's accent), the
   letters' colour, and how they're drawn (FAV_STYLE): rounded for Classic,
   refracted for Glass, pixels for Terminal, an outline for Blueprint, a hard
   shadow for Neo Brutalism, a colour split for Vaporwave, a gloss for
   Skeuomorphism, a tilt for Notebook. */
const FAV_STYLE = { classic:'round', glass:'glass', paper:'tilt', skeuo:'gloss', aero:'gloss', vapor:'glitch', brutal:'shadow', terminal:'pixel', blueprint:'outline',
                    'o-paper':'tilt', 'o-brutal':'shadow', 'o-scifi':'glow', 'o-terminal':'pixel', 'o-blueprint':'outline', retro:'pixel' };
const FAV = {
  paper:     { shape:'square', ink:'#3a2f1c', bg(x, N){ x.fillStyle = '#fff3a0'; x.fillRect(0, 0, N, N); x.fillStyle = 'rgba(80,110,160,.35)'; for (let y = 24; y < N; y += 13) x.fillRect(0, y, N, 1.5);
               x.fillStyle = 'rgba(255,255,255,.8)'; x.fillRect(N/2 - 13, 0, 26, 8); } },
  y2k:       { shape:'circle', ink:'#0b0d10', bg(x, N){ const g = x.createLinearGradient(0, 0, 0, N); [[0, '#fff'], [.36, '#e3e9ef'], [.5, '#9aa8b8'], [.62, '#dfe6ee'], [1, '#fff']].forEach(s => g.addColorStop(s[0], s[1]));
               x.fillStyle = g; x.fillRect(0, 0, N, N); x.strokeStyle = '#c8ff2e'; x.lineWidth = 5; x.beginPath(); x.arc(N/2, N/2, N/2 - 2.5, 0, 7); x.stroke(); } },
  vapor:     { ink:'#fff', bg(x, N){ const g = x.createLinearGradient(0, 0, 0, N); g.addColorStop(0, '#7a4dff'); g.addColorStop(.55, '#ff5fbf'); g.addColorStop(1, '#ffb36b');
               x.fillStyle = g; x.fillRect(0, 0, N, N); x.fillStyle = 'rgba(40,10,80,.55)'; [45, 52, 58].forEach((y, i) => x.fillRect(0, y, N, 2 + i)); } },
  studio:    { ink:'#fff', bg(x, N){ x.fillStyle = '#6b4fd0'; x.fillRect(0, 0, N, N); } },
  apple:     { ink:'#fff', bg(x, N){ x.fillStyle = '#0071e3'; x.fillRect(0, 0, N, N); } },
  aero:      { ink:'#fff', bg(x, N){ const ev = document.documentElement.getAttribute('data-mode') === 'dark', g = x.createLinearGradient(0, 0, 0, N);
               (ev ? [[0, '#ff8a70'], [.49, '#d4140c'], [.5, '#8e0603'], [1, '#e0261c']] : [[0, '#9fe3ff'], [.49, '#2aa4ef'], [.5, '#0b7fd0'], [1, '#4fc0ff']]).forEach(s => g.addColorStop(s[0], s[1]));
               x.fillStyle = g; x.fillRect(0, 0, N, N); } },
  softclub:  { shape:'square', ink:'#1d48c8', bg(x, N){ x.fillStyle = '#e4f0f1'; x.fillRect(0, 0, N, N); x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(0, N - 9, N, 2); } },
  coquette:  { shape:'circle', ink:'#b8325a', bg(x, N){ x.fillStyle = '#f9dce3'; x.fillRect(0, 0, N, N);          // a ring of pearls round the edge
               for (let i = 0; i < 18; i++){ const a = i / 18 * Math.PI * 2, px = N/2 + Math.cos(a) * (N/2 - 4.5), py = N/2 + Math.sin(a) * (N/2 - 4.5), g = x.createRadialGradient(px - 1, py - 1.2, .3, px, py, 3.4);
                 g.addColorStop(0, '#fff'); g.addColorStop(.6, '#f1e3df'); g.addColorStop(1, '#c9a9a6'); x.fillStyle = g; x.beginPath(); x.arc(px, py, 3.2, 0, 7); x.fill(); } } },
  editorial: { shape:'square', ink:'#1a1814', bg(x, N){ x.fillStyle = '#f4f0e8'; x.fillRect(0, 0, N, N); x.fillStyle = '#1a1814'; x.fillRect(0, 0, N, 5); x.fillStyle = '#b5432a'; x.fillRect(0, N - 4, N, 4); } },
  swiss:     { shape:'square', ink:'#fff', bg(x, N){ x.fillStyle = '#e8112d'; x.fillRect(0, 0, N, N); x.fillStyle = '#000'; x.fillRect(0, 0, N, 7); } },
  deco:      { shape:'square', ink:'#d4af37', bg(x, N){ x.fillStyle = '#0d0f12'; x.fillRect(0, 0, N, N); x.strokeStyle = '#d4af37'; x.lineWidth = 2; x.strokeRect(3, 3, N - 6, N - 6); x.lineWidth = 1; x.strokeRect(7.5, 7.5, N - 15, N - 15); } },
  brutal:    { shape:'square', ink:'#0047ff', bg(x, N){ x.fillStyle = '#ffe94a'; x.fillRect(0, 0, N, N); x.strokeStyle = '#000'; x.lineWidth = 8; x.strokeRect(0, 0, N, N); } },
  maximal:   { shape:'square', ink:'#14121a', bg(x, N){ [['#f5419e', 0, 0], ['#f6bd1e', N/2, 0], ['#2b6fd0', 0, N/2], ['#14a594', N/2, N/2]].forEach(q => { x.fillStyle = q[0]; x.fillRect(q[1], q[2], N/2, N/2); }); } },
  scifi:     { shape:'cut', ink:'#08090b', bg(x, N){ x.fillStyle = '#d4ff00'; x.fillRect(0, 0, N, N); x.fillStyle = '#08090b'; x.fillRect(0, N - 7, N, 7); } },
  surreal:   { shape:'square', ink:'#fff', bg(x, N){ const g = x.createLinearGradient(0, 0, 0, N); g.addColorStop(0, '#6f9fd0'); g.addColorStop(.55, '#dbe6ef'); g.addColorStop(.56, '#aebccb'); g.addColorStop(1, '#e8eef3');
               x.fillStyle = g; x.fillRect(0, 0, N, N); const o = x.createRadialGradient(N * .62, N * .24, 1, N * .66, N * .3, N * .2); o.addColorStop(0, '#fff'); o.addColorStop(.5, '#a9bdd0'); o.addColorStop(.56, '#56606c'); o.addColorStop(1, '#2a3038');
               x.fillStyle = o; x.beginPath(); x.arc(N * .68, N * .3, N * .18, 0, 7); x.fill(); } },
  acid:      { shape:'square', ink:'#0e0b14', bg(x, N){ x.fillStyle = '#c4b3f7'; x.fillRect(0, 0, N, N);      // lilac, a band of acid green dragged down through it
               const g = x.createLinearGradient(0, N * .3, 0, N * .78); g.addColorStop(0, 'rgba(195,245,60,0)'); g.addColorStop(.35, '#c3f53c'); g.addColorStop(1, 'rgba(195,245,60,0)');
               x.fillStyle = g; x.fillRect(0, N * .3, N, N * .48); x.fillStyle = 'rgba(236,230,253,.5)'; [5, 13, 22, 37, 44, 51, 58].forEach((px, i) => x.fillRect(px, N * .3, 1 + i % 2, N * (.4 + i % 3 * .1))); } },
  grunge:    { shape:'square', ink:'#ecec9a', bg(x, N){ x.fillStyle = '#0c0b0a'; x.fillRect(0, 0, N, N);      // the sheet, a red plate across its head with a halftone screen in it
               const a = 4, b = N - 4, c = 4 + N * .5, r = 7; x.fillStyle = '#d21c36'; x.beginPath(); x.moveTo(a + r, a); x.arcTo(b, a, b, c, r); x.arcTo(b, c, a, c, r); x.arcTo(a, c, a, a, r); x.arcTo(a, a, b, a, r); x.closePath(); x.fill(); x.save(); x.clip();
               x.fillStyle = 'rgba(12,2,5,.42)'; for (let j = 0; j * 4 < N * .56; j++) for (let i = 0; i * 4 < N; i++){ x.beginPath(); x.arc(i * 4 + (j % 2) * 2, 4 + j * 4, 1.1, 0, 7); x.fill(); } x.restore(); } },
  synth:     { ink:'#fff', bg(x, N){ const g = x.createLinearGradient(0, 0, 0, N); g.addColorStop(0, '#1c0b30'); g.addColorStop(.6, '#5a1c5e'); g.addColorStop(1, '#c8406f');      // a dusk sky, the banded sun rising at the foot
               x.fillStyle = g; x.fillRect(0, 0, N, N); const s = x.createLinearGradient(0, N * .55, 0, N); s.addColorStop(0, '#ffd27a'); s.addColorStop(1, '#ff3f86');
               x.fillStyle = s; x.beginPath(); x.arc(N/2, N, N * .4, Math.PI, 0); x.fill(); x.save(); x.clip(); x.fillStyle = '#7a2160'; [N - 15, N - 9, N - 4].forEach((y, i) => x.fillRect(0, y, N, 1.5 + i)); x.restore(); } },      // (the gaps cut to the sun: they ran the whole width of the icon)
  terminal:  { shape:'square', ink:'#39ff9e', bg(x, N){ x.fillStyle = '#05080a'; x.fillRect(0, 0, N, N); x.strokeStyle = '#39ff9e'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, N - 3, N - 3); } },
  saul:      { shape:'square', ink:'#ffcc33', bg(x, N){ x.fillStyle = '#0b1638'; x.fillRect(0, 0, N, N); [['#d7263d', 0], ['#fff', N/3], ['#2a4fb8', 2*N/3]].forEach(c => { x.fillStyle = c[0]; x.fillRect(c[1], N - 7, N/3, 7); }); } },
  blueprint: { shape:'square', ink:'#fff', bg(x, N){ x.fillStyle = '#0b3a66'; x.fillRect(0, 0, N, N); x.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 8; i < N; i += 12){ x.fillRect(i, 0, 1, N); x.fillRect(0, i, N, 1); } } }
};
function favThreshold(x, n, cut, soft){            // alpha: a soft step at `cut` (rounds or squares off the edges)
  const d = x.getImageData(0, 0, n, n), a = d.data, h = (soft || 1) / 2;
  for (let i = 3; i < a.length; i += 4) a[i] = Math.max(0, Math.min(255, (a[i] - (cut - h)) / (2 * h) * 255));
  x.putImageData(d, 0, 0);
}
function paintFavicon(){
  try {
    const root = document.documentElement, cs = getComputedStyle(root);
    const sk = root.getAttribute('data-skin'), fv = FAV[sk] || {};
    const bg = cs.getPropertyValue('--accent').trim(), ink = fv.ink || cs.getPropertyValue('--accent-ink').trim() || '#fff';
    const style = FAV_STYLE[sk] || 'plain', key = sk + bg + ink + style;
    if (!bg || key === favLast) return;
    /* Better Call Saul: the spinning Saul himself (browsers that animate a GIF favicon spin him) */
    if (sk === 'saul'){ document.querySelectorAll('link[rel~="icon"]').forEach(l => { l.type = 'image/gif'; l.href = '/images/th/saul.gif'; }); favLast = key; return; }
    const draw = () => {
      const N = 64, mk = n => { const c = document.createElement('canvas'); c.width = c.height = n || N; return c; };
      /* the letters, in a colour (or a gradient, made by fill(x)), in a shape */
      const letters = (fill, shape) => {
        const c = mk(), x = c.getContext('2d');
        if (shape === 'pixel'){
          const s = mk(23), sx = s.getContext('2d'); sx.drawImage(favImg, 0, 0, 23, 23); favThreshold(sx, 23, 112);
          x.imageSmoothingEnabled = false; x.drawImage(s, 0, 0, N, N);
        } else if (shape === 'round'){
          x.filter = 'blur(2.4px)'; x.drawImage(favImg, 0, 0, N, N); x.filter = 'none'; favThreshold(x, N, 128, 40);
        } else x.drawImage(favImg, 0, 0, N, N);
        x.globalCompositeOperation = 'source-in';
        x.fillStyle = typeof fill === 'function' ? fill(x) : fill; x.fillRect(0, 0, N, N);
        return c;
      };
      const c = mk(), x = c.getContext('2d'), r = N * 0.22;
      x.beginPath();
      if (fv.shape === 'circle') x.arc(N / 2, N / 2, N / 2, 0, Math.PI * 2);
      else if (fv.shape === 'square') x.rect(0, 0, N, N);
      else if (fv.shape === 'cut'){ x.moveTo(0, 0); x.lineTo(N - 17, 0); x.lineTo(N, 17); x.lineTo(N, N); x.lineTo(0, N); x.closePath(); }
      else { x.moveTo(r, 0); x.arcTo(N, 0, N, N, r); x.arcTo(N, N, 0, N, r); x.arcTo(0, N, 0, 0, r); x.arcTo(0, 0, N, 0, r); x.closePath(); }
      x.fillStyle = bg; x.fill();
      x.save(); x.clip();
      if (fv.bg) fv.bg(x, N);
      if (style === 'glass'){
        /* a pane: a sheen across the top, the letters with light through them and a colour fringe */
        const g = x.createLinearGradient(0, 0, N * .7, N); g.addColorStop(0, 'rgba(255,255,255,.38)'); g.addColorStop(.45, 'rgba(255,255,255,.06)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.fillRect(0, 0, N, N);
        x.globalAlpha = .7; x.drawImage(letters('#00d6ff'), -1.6, 0); x.drawImage(letters('#ff4fc0'), 1.6, 0); x.globalAlpha = 1;
        /* a diagonal band where the letters thin out, as if light passes through them */
        const L = letters(ink), lx = L.getContext('2d'), band = lx.createLinearGradient(0, 0, N * .45, N);
        band.addColorStop(.38, 'rgba(0,0,0,0)'); band.addColorStop(.5, 'rgba(0,0,0,.5)'); band.addColorStop(.62, 'rgba(0,0,0,0)');
        lx.globalCompositeOperation = 'destination-out'; lx.fillStyle = band; lx.fillRect(0, 0, N, N);
        x.drawImage(L, 0, 0);
      } else if (style === 'outline'){
        const o = mk(), ox = o.getContext('2d'), L = letters(ink);
        for (let a = 0; a < 16; a++) ox.drawImage(L, Math.cos(a / 8 * Math.PI) * 2.2, Math.sin(a / 8 * Math.PI) * 2.2);
        ox.globalCompositeOperation = 'destination-out'; ox.drawImage(L, 0, 0);
        x.drawImage(o, 0, 0);
      } else if (style === 'shadow'){
        x.drawImage(letters('rgba(0,0,0,.85)'), 3, 3); x.drawImage(letters(ink), 0, 0);
      } else if (style === 'glow'){
        /* neon: a white glow behind the letters */
        x.shadowColor = 'rgba(255,255,255,.95)'; x.shadowBlur = 6; const L = letters(ink); x.drawImage(L, 0, 0); x.drawImage(L, 0, 0); x.shadowBlur = 0;
      } else if (style === 'glitch'){
        /* the letters split into two colours, slightly apart */
        x.globalAlpha = .9; x.drawImage(letters('#ff2e88'), -2, 0); x.drawImage(letters('#00e1ff'), 2, 0); x.globalAlpha = 1;
        x.drawImage(letters(ink), 0, 0);
      } else if (style === 'gloss'){
        /* an app icon: light falling from the top, a gloss over the upper half, the letters pressed in */
        const g = x.createLinearGradient(0, 0, 0, N); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.22)');
        x.fillStyle = g; x.fillRect(0, 0, N, N);
        x.drawImage(letters('rgba(0,0,0,.35)'), 0, 1.5); x.drawImage(letters(ink), 0, 0);
        x.beginPath(); x.ellipse(N / 2, -N * .12, N * .78, N * .52, 0, 0, Math.PI * 2);
        const s = x.createLinearGradient(0, 0, 0, N * .4); s.addColorStop(0, 'rgba(255,255,255,.55)'); s.addColorStop(1, 'rgba(255,255,255,.08)');
        x.fillStyle = s; x.fill();
      } else if (style === 'tilt'){
        x.translate(N / 2, N / 2); x.rotate(-0.1); x.scale(.92, .92); x.translate(-N / 2, -N / 2); x.drawImage(letters(ink, 'round'), 0, 0);
      } else x.drawImage(letters(ink, style === 'round' || style === 'pixel' ? style : ''), 0, 0);
      x.restore();
      const url = c.toDataURL('image/png');
      document.querySelectorAll('link[rel~="icon"]').forEach(l => { l.type = 'image/png'; l.href = url; });
      favLast = key;
    };
    if (favImg && favImg.complete && favImg.naturalWidth) draw();
    else if (!favImg){ favImg = new Image(); favImg.onload = draw; favImg.src = '/images/msc-letters.png'; }
  } catch { /* no canvas: the fixed icon stays */ }
}
/* after the look has settled and the page's <link>s exist */
function queueFavicon(){
  clearTimeout(favTimer);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintFavicon, { once:true });
  else favTimer = setTimeout(paintFavicon, 0);
}

/* ── each theme's icons ─────────────────────────────────────────────
   A theme picks its icons (SKINS ic / is; a custom theme its own). Display →
   Icon colour / Icon style can override them for every theme: tt.iconcolour
   (auto | tile | accent) and tt.iconstyle (auto | icons | emoji). Before
   these existed the two switches were tt.tileicons and tt.gameicons, whose
   defaults were tile and icons, so only someone who picked accent or emoji
   had made a choice; that choice is kept as an override. */
function iconsFor(st){
  const sk = SKINS.find(s => s.id === st.skin) || SKINS[0];
  let colour = sk.ic || 'tile', style = sk.is || 'icons';
  if (st.skin === 'custom'){
    colour = st.custom.iconColour === 'accent' ? 'accent' : 'tile';
    style = st.custom.iconStyle === 'emoji' ? 'emoji' : 'icons';
  }
  const oc = get('tt.iconcolour', null), os = get('tt.iconstyle', null);
  if (oc === 'tile' || oc === 'accent') colour = oc;
  else if (oc == null && get('tt.tileicons', '') === 'accent') colour = 'accent';
  if (os === 'icons' || os === 'emoji') style = os;
  else if (os == null && get('tt.gameicons', '') === 'emoji') style = 'emoji';
  return { colour, style };
}
/* what the Display switches show: auto, or the override (old switches included) */
function iconChoice(){
  const oc = get('tt.iconcolour', null), os = get('tt.iconstyle', null);
  return {
    colour: oc === 'tile' || oc === 'accent' ? oc : (oc == null && get('tt.tileicons', '') === 'accent' ? 'accent' : 'auto'),
    style: os === 'icons' || os === 'emoji' ? os : (os == null && get('tt.gameicons', '') === 'emoji' ? 'emoji' : 'auto')
  };
}
/* a theme's own typefaces, fetched only once someone picks it (the shared
   ones are already linked by every page) */
/* a theme's own script (js: its name, /skins/<js>.js), for what a stylesheet can't do (Windows XP's windows
   you can drag, the cities' line and weather). Loaded once, the first time that theme is on; it watches
   html[data-skin] itself (tt:look) and tidies up when another theme is picked. */
const skinJsDone = {};
function skinJs(id){
  try {
    const sk = SKINS.find(s => s.id === id), f = sk && sk.js;
    if (!f || skinJsDone[f]) return;
    skinJsDone[f] = 1;
    const sc = document.createElement('script'); sc.src = '/skins/' + f + '.js?v=' + ASSET_V; sc.async = true;
    (document.head || document.documentElement).appendChild(sc);
  } catch {}
}
function skinFont(id){
  try {
    const sk = SKINS.find(s => s.id === id);
    if (!sk || !sk.font) return;
    const href = 'https://fonts.googleapis.com/css2?' + sk.font + '&display=swap';
    if (document.querySelector('link[data-skinfont="' + id + '"]')) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = href; l.setAttribute('data-skinfont', id);
    (document.head || document.documentElement).appendChild(l);
  } catch {}
}

/* Each theme's own stylesheet (/skins/<file>.css). While the page is still
   loading it's written straight into the document, so it's there before the
   first paint. Later (a theme picked in Settings) it's fetched, and the theme
   goes on once it has arrived, so there's no moment of half a look.
   true = ready to wear. */
const skinCssState = {};
let skinWaiting = null;                           // the look asked for while its stylesheet was on the way
function skinCss(id){
  const sk = SKINS.find(s => s.id === id), file = sk && sk.css;
  if (!file || skinCssState[file] === 'ready') return true;
  if (skinCssState[file] === 'loading') return false;
  const href = '/skins/' + file + '.css?v=' + ASSET_V, cs = document.currentScript;
  if (document.readyState === 'loading' && cs && !cs.async && !cs.defer){
    document.write('<link rel="stylesheet" href="' + href + '" data-skincss="' + file + '">');
    skinCssState[file] = 'ready';
    return true;
  }
  skinCssState[file] = 'loading';
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.href = href; l.setAttribute('data-skincss', file);
  l.onload = l.onerror = () => { skinCssState[file] = 'ready'; const st = skinWaiting; skinWaiting = null; apply(st || undefined); };
  (document.head || document.documentElement).appendChild(l);
  return false;
}
/* fetch every theme's stylesheet ahead (Settings does, as it opens), so picking one is instant */
function warmSkins(){
  try { [...new Set(SKINS.map(s => s.css).filter(Boolean))].forEach(f => { if (!skinCssState[f]) fetch('/skins/' + f + '.css?v=' + ASSET_V).catch(() => {}); }); } catch {}
}

/* ── Animation: the moving backgrounds and the page transitions ───────
   One switch (Settings → Animation; tt.fx on | off). Off also with Reduce
   motion, and by default for anyone whose device asks for less motion.
   html[data-fx] carries it; fx.js and the themes' stylesheets read it. */
function fxOn(){
  if (window.TT_NOSKIN) return false;
  if (get(LS.motion, 'normal') === 'reduced') return false;
  const v = get('tt.fx', null);
  if (v === 'off') return false;
  if (v === 'on') return true;
  try { return !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return true; }
}

/* Y2K Futurism, Frutiger Aero and Gen X Soft Club change page with a view transition where the browser
   has them across pages (Chromium, Safari 18.2+): the page being left stays on screen while the new one
   comes on over it (fx.js, y2k.css, theme.css, softclub.css). Both pages have to ask for it, so the rule
   is kept in step with the look. */
const VT_OK = typeof window !== 'undefined' && 'CSSViewTransitionRule' in window;
function vtOptIn(want){
  try {
    let el = document.getElementById('tt-vt');
    if (want && VT_OK && !el){ el = document.createElement('style'); el.id = 'tt-vt'; el.textContent = '@view-transition{navigation:auto}'; (document.head || document.documentElement).appendChild(el); }
    else if ((!want || !VT_OK) && el) el.remove();
  } catch {}
}
function apply(state){
  const st = paint(state);
  try { dispatchEvent(new CustomEvent('tt:look')); } catch {}
  return st;
}
/* Surrealism's gallery (the owner, 26 November 2026): six places, each page on its own one, every page moving on to the
   next at midnight (this device's time), so they're all fresh each day; today (the 26th) each page has the place it always
   had. The gallery buttons (surreal.js, surShift) move one page on or back for the rest of the day (msc.su: { day, off }). */
const SU_SCENES = ['home', 'tt', 'plan', 'slot', 'surf', 'wreck',
  'forest'];   // (28 November 2026: the billboard in the forest, so the seven main pages each have their own place every day)
/* Each main page its own slot (the owner, 27 November 2026: "a lot of double up or some backgrounds are completely gone":
   four pages shared one place, and a place could spend a day only on pages hardly anyone opens). The main pages take one
   slot each, in the order people move between them, so none of them shows the same place as another on a day (with as many
   places as main pages); the rest share with a page they aren't next to. */
const SU_SLOT = { home:0, timetable:1, games:2, calendar:3, free:4, revision:5, resources:6,
  themes:3, mahjong:4, hkmahjong:4, finder:5, notes:6, tas:1 };
const suBase = pg => SU_SLOT[pg] != null ? SU_SLOT[pg] : 0;
const suDay = () => { const d = new Date(); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 10, 26)) / 864e5); };
function suState(){
  try { const s = JSON.parse(localStorage.getItem('msc.su') || 'null'); if (s && s.day === suDay() && s.off && typeof s.off === 'object') return s; } catch {}
  return { day: suDay(), off: {} };
}
function surScene(pg){
  pg = pg || PG || 'home';
  const i = suBase(pg) + suDay() + (Number(suState().off[pg]) || 0);
  return SU_SCENES[((i % SU_SCENES.length) + SU_SCENES.length) % SU_SCENES.length];
}
function surShift(pg, d){
  const s = suState(); s.off[pg] = (Number(s.off[pg]) || 0) + d;
  try { localStorage.setItem('msc.su', JSON.stringify(s)); } catch {}
  return surScene(pg);
}

function paint(state){
  const st = state || readState();
  const root = document.documentElement;
  if (!skinCss(st.skin)){ skinWaiting = state || null; return st; }   // its stylesheet is on the way: this runs again when it lands
  queueFavicon();

  root.setAttribute('data-skin', st.skin);
  root.setAttribute('data-pg', PG);
  /* Surrealism's place for this page today (surScene): set with the theme, so the first paint already shows it */
  if (st.skin === 'surreal') root.setAttribute('data-su', surScene(PG)); else root.removeAttribute('data-su');
  /* Vaporwave's desktop (its Windows 95 chrome, its windows) is everything in skins/vapor.css under html.vw-next. It goes on
     here, so the first paint already has it: fx/vapor.js, which puts it on too, can arrive after the page is drawn. */
  root.classList.toggle('vw-next', st.skin === 'vapor');
  { const sk = SKINS.find(s => s.id === st.skin); if (sk && sk.city) root.setAttribute('data-city', sk.cityAs || sk.id); else root.removeAttribute('data-city'); }
  root.toggleAttribute('data-ed', st.skin === 'ed'); edImg(st.skin === 'ed');
  /* Windows XP: a page kept maximised (skins/xp.js, msc.xpmax) is maximised from the first paint, not after its script */
  if (st.skin === 'xp' && PG !== 'home'){ let m = null; try { m = JSON.parse(localStorage.getItem('msc.xpmax')); } catch {} root.classList.toggle('xpmaxed', !!(m && m[PG === 'timetable' ? 'timetable' : 'page'])); }
  else root.classList.remove('xpmaxed');
  root.setAttribute('data-fx', fxOn() ? 'on' : 'off');
  /* (Windows XP: always, Animation on or off: its page change is an instant swap that only keeps the desktop from blinking) */
  vtOptIn(((st.skin === 'y2k' || st.skin === 'aero' || st.skin === 'softclub' || st.skin === 'paper' || st.skin === 'synth' || st.skin === 'vector' || st.skin === 'acid' || st.skin === 'grunge') && fxOn()) || st.skin === 'xp');      /* (paper: Notebook's page turns over, fx.js ppTurn; synth: one scene dissolves into the next, fx.js pagereveal; vector: the page slides along the margins' bars, fx.js vhReveal) */
  const ic = iconsFor(st);
  root.setAttribute('data-tileicons', ic.colour);   // icons: a colour each (tile) or the theme's (accent)
  root.setAttribute('data-gameicons', ic.style);    // icons or emoji
  skinFont(st.skin); skinJs(st.skin);
  /* the colour clouds behind everything (theme.css): Glass always, a custom
     theme with the Clouds backdrop. data-clouds: off | still | move */
  let clouds = 'off';
  root.style.removeProperty('--glass-a'); root.style.removeProperty('--glass-b');
  if (st.skin === 'glass'){
    const m = st.mode === 'light' ? 'light' : 'dark';
    cloudArgs = { fields: GLASS[m], cap: GLASS_CAP[m], thr: m === 'dark' ? 0.55 : 0.52, size: 1, dark: m === 'dark' };   // only the higher peaks show
    clouds = get('tt.glassanim', '') === 'on' ? 'move' : 'still';
  }
  if (st.skin === 'custom' && st.custom.backdrop === 'clouds'){
    const c = st.custom, K = [3.4, 3.2, 3.0, 2.6];
    const fields = [c.cloud1, c.cloud2, c.cloud3, c.cloud4].map((h, i) => hex01(h).concat(K[i]));
    cloudArgs = { fields, cap: Math.max(.1, Math.min(.95, (+c.cloudStrength || 55) / 100)), thr: 0.53,
                  size: Math.max(.5, Math.min(2, (+c.cloudSize || 100) / 100)), dark: inkFor(c.bg) === '#fff' };
    clouds = c.cloudAnim ? 'move' : 'still';
  }
  if (clouds !== 'off'){ setCloudVars(root); vetClouds(root);
    root.style.setProperty('--cloud-d', '-' + ((Date.now() - cloudT0) / 1000).toFixed(2) + 's'); }     // where the drift has got to
  root.setAttribute('data-clouds', clouds);
  /* a theme with one palette of its own (only: 'light'): always that, whatever the switch says (Surrealism, 26 November 2026) */
  const onlyMode = (SKINS.find(s => s.id === st.skin) || {}).only;
  root.setAttribute('data-mode', onlyMode || st.mode);
  root.setAttribute('data-nownext', get('tt.nownext', true) === false ? 'off' : 'on');   // Display → Now and Next
  /* Keep native controls (the datalist autocomplete popup, text inputs,
     scrollbars) in step with the effective palette. Without this a dark page
     keeps a light native popup, and its option text — which inherits the
     input's light colour — renders white-on-white. Custom follows its own
     background's darkness; the fixed-dark skins are always dark. */
  root.style.colorScheme =
      st.skin === 'custom'
        ? (inkFor(st.custom.bg) === '#fff' ? 'dark' : 'light')
    : (SKINS.find(s => s.id === st.skin) || {}).only || ((SKINS.find(s => s.id === st.skin) || {}).both === false
        ? 'dark'
        : (st.mode === 'dark' ? 'dark' : 'light'));
  root.classList.toggle('zen', !!st.zen);
  root.setAttribute('data-contrast', st.contrast);
  /* The compact grid positions cards absolutely via [data-view]; without this
     set before first paint they flow in document order and every column
     stacks out of alignment. */
  root.setAttribute('data-view', st.view);
  root.setAttribute('data-header', st.header);
  root.classList.toggle('nooutline', !st.outline);
  root.setAttribute('data-motion', st.motion);
  root.style.setProperty('--text-scale', st.textScale);
  root.style.setProperty('--ui-zoom', st.zoom);

  CUSTOM_VARS.forEach(v => root.style.removeProperty(v));
  if (st.skin !== 'custom') return st;

  const c = st.custom, S = (k,v) => root.style.setProperty(k, v);
  S('--bg', c.bg);
  S('--bg-img',
      c.backdrop === 'gradient'
        ? 'linear-gradient(160deg, ' + c.accent + '22, transparent 55%), ' +
          'linear-gradient(20deg, ' + c.accent2 + '1f, transparent 60%)'
    : c.backdrop === 'clouds'
        ? cloudGrain(inkFor(c.bg) === '#fff')
    : c.backdrop === 'mesh'
        ? 'radial-gradient(58vw 58vw at 12% 8%, ' + c.accent + '66, transparent 60%),' +
          'radial-gradient(52vw 52vw at 88% 16%, ' + c.accent2 + '5c, transparent 62%),' +
          'radial-gradient(56vw 56vw at 50% 96%, ' + c.accent + '40, transparent 60%)'
        : 'none');

  if (c.glass){
    S('--panel',   'rgba(255,255,255,' + (inkFor(c.bg) === '#fff' ? '.10' : '.55') + ')');
    S('--panel-2', 'rgba(255,255,255,' + (inkFor(c.bg) === '#fff' ? '.06' : '.38') + ')');
    S('--line',    'rgba(255,255,255,' + (inkFor(c.bg) === '#fff' ? '.22' : '.8')  + ')');
  } else {
    S('--panel', c.panel);
    S('--panel-2', 'color-mix(in srgb, ' + c.panel + ' 90%, ' + c.text + ')');
    S('--line', c.line);
  }

  S('--text', c.text);
  S('--muted', 'color-mix(in srgb, ' + c.text + ' 58%, ' + (c.glass ? c.bg : c.panel) + ')');
  S('--accent', c.accent);
  S('--accent-ink', inkFor(c.accent));
  S('--card-radius', c.radius + 'px');
  S('--radius', Math.max(4, Math.round(c.radius * 0.85)) + 'px');
  S('--tint', c.tint + '%');
  S('--card-border', c.border + 'px solid ' + (c.glass ? 'rgba(255,255,255,.24)' : c.line));
  S('--card-accent', '4px');
  S('--shadow',
      c.shadow === 'none' ? 'none'
    : c.shadow === 'hard' ? (c.border >= 2 ? '5px 5px 0 ' + c.line : '0 3px 0 ' + c.line)
    : '0 1px 3px rgba(0,0,0,.10)');
  S('--shadow-hi',
      c.shadow === 'none' ? 'none'
    : c.shadow === 'hard' ? (c.border >= 2 ? '8px 8px 0 ' + c.line : '0 5px 0 ' + c.line)
    : '0 4px 16px rgba(0,0,0,.16)');
  const f = '"' + c.font + '", system-ui, sans-serif';
  S('--font-ui', f); S('--font-display', f); S('--font-num', f);
  S('--display-tt', 'normal'); S('--display-ls', '-.01em');
  root.classList.toggle('customglass', !!c.glass);
  return st;
}

/* ── theme codes: a custom theme as a short line of text to share ─────
   MSC-<base64url>: a version byte, the six colours, the sizes, the font (by
   its place in CUSTOM_FONTS, so that list only ever grows at the end), the
   switches, the four cloud colours when the backdrop is Clouds, and a check
   byte so a mistyped code is caught rather than half-applied. */
const CODE_BACKDROPS = ['solid', 'gradient', 'mesh', 'clouds'], CODE_SHADOWS = ['none', 'soft', 'hard'];
const CODE_COLOURS = ['bg', 'panel', 'text', 'accent', 'line', 'accent2'], CODE_CLOUDS = ['cloud1', 'cloud2', 'cloud3', 'cloud4'];
const clampN = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)));
const hexOk = h => /^#[0-9a-f]{6}$/i.test(String(h || ''));
function themeCode(c){
  c = Object.assign({}, CUSTOM_DEFAULTS, c || {});
  const b = [1];
  const col = h => { const n = parseInt(hexOk(h) ? h.slice(1) : '000000', 16); b.push(n >> 16 & 255, n >> 8 & 255, n & 255); };
  CODE_COLOURS.forEach(k => col(c[k]));
  const bd = Math.max(0, CODE_BACKDROPS.indexOf(c.backdrop)), sh = Math.max(0, CODE_SHADOWS.indexOf(c.shadow));
  b.push(clampN(c.radius, 0, 26), clampN(c.tint, 0, 70), Math.max(0, CUSTOM_FONTS.indexOf(c.font)), clampN(c.border, 0, 4),
         bd | sh << 2 | (c.glass ? 16 : 0) | (c.iconColour === 'accent' ? 32 : 0) | (c.iconStyle === 'emoji' ? 64 : 0) | (c.cloudAnim ? 128 : 0));
  if (CODE_BACKDROPS[bd] === 'clouds'){ CODE_CLOUDS.forEach(k => col(c[k])); b.push(clampN(c.cloudStrength, 15, 90), clampN(c.cloudSize / 10, 5, 20)); }
  let sum = 7; b.forEach(x => { sum = (sum * 31 + x) & 255; }); b.push(sum);
  return 'MSC-' + btoa(String.fromCharCode.apply(null, b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/* the custom theme in a code, or null if it isn't one */
function parseThemeCode(text){
  try {
    const raw = String(text || '').replace(/\s+/g, '').replace(/^msc-?/i, '').replace(/-/g, '+').replace(/_/g, '/');
    if (!raw || !/^[A-Za-z0-9+/]+$/.test(raw)) return null;
    const bin = atob(raw + '==='.slice((raw.length + 3) % 4)), b = Array.from(bin, ch => ch.charCodeAt(0));
    if (b.length < 25 || b[0] !== 1) return null;
    let sum = 7; b.slice(0, -1).forEach(x => { sum = (sum * 31 + x) & 255; });
    if (sum !== b[b.length - 1]) return null;
    let i = 1;
    const col = () => '#' + [b[i++], b[i++], b[i++]].map(x => x.toString(16).padStart(2, '0')).join('');
    const c = Object.assign({}, CUSTOM_DEFAULTS);
    CODE_COLOURS.forEach(k => { c[k] = col(); });
    c.radius = Math.min(26, b[i++]); c.tint = Math.min(70, b[i++]);
    c.font = CUSTOM_FONTS[b[i++]] || CUSTOM_DEFAULTS.font; c.border = Math.min(4, b[i++]);
    const f = b[i++];
    c.backdrop = CODE_BACKDROPS[f & 3]; c.shadow = CODE_SHADOWS[(f >> 2) & 3] || 'soft';
    c.glass = !!(f & 16); c.iconColour = f & 32 ? 'accent' : 'tile'; c.iconStyle = f & 64 ? 'emoji' : 'icons'; c.cloudAnim = !!(f & 128);
    if (c.backdrop === 'clouds'){
      if (b.length < i + 15) return null;
      CODE_CLOUDS.forEach(k => { c[k] = col(); });
      c.cloudStrength = clampN(b[i++], 15, 90); c.cloudSize = clampN(b[i++], 5, 20) * 10;
    }
    return c;
  } catch { return null; }
}
/* switch to the custom theme from a code. The custom theme it replaces is kept
   (tt.custom_prev) so it can be put back. Gives the theme, or null. */
function useThemeCode(text){
  const c = parseThemeCode(text);
  if (!c) return null;
  const cur = get(LS.custom, null);
  if (cur && themeCode(cur) !== themeCode(c)) set('tt.custom_prev', cur);
  set(LS.custom, c); set(LS.skin, 'custom');
  apply();
  return c;
}

/* The two Settings dialogs (settings.js, index.html) share these pieces.
   codeBox: the custom theme's "Copy code / Enter a code" row (inside the Custom
   panel only), in el; after()
   runs once a code has changed the theme (to redraw the custom controls). */
function codeBox(el, after){
  if (!el) return;
  const DEF = 'Share your theme, or use someone else’s.';
  el.innerHTML = '<div class="tcbtns"><button class="btn" type="button" data-a="copy">Copy my theme’s code</button>' +
    '<button class="btn" type="button" data-a="enter">Enter a code</button></div>' +
    '<div class="tcin" hidden><input type="text" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="Paste a theme code" aria-label="Theme code">' +
    '<button class="btn primary" type="button" data-a="use">Use</button></div><div class="hint tcmsg" aria-live="polite"></div>';
  const q = s => el.querySelector(s), box = q('.tcin'), inp = q('input'), msg = q('.tcmsg');
  const say = (html) => { msg.innerHTML = html || DEF; const u = msg.querySelector('[data-a="undo"]'); if (u) u.onclick = undo; };
  const undo = () => {
    const prev = get('tt.custom_prev', null); if (!prev) return;
    set(LS.custom, Object.assign({}, CUSTOM_DEFAULTS, prev)); set('tt.custom_prev', null);
    apply(); say('Your previous custom theme is back.'); if (after) after();
  };
  /* a code used here or from What's new put a theme aside: offer it back */
  const offerBack = () => get('tt.custom_prev', null) ? ' <button class="flinklike" type="button" data-a="undo">Put back your previous custom theme</button>' : '';
  q('[data-a="copy"]').onclick = () => {
    const code = themeCode(get(LS.custom, {}));
    box.hidden = false; inp.value = code; inp.select();
    const done = () => say('Copied. Anyone can paste it into Enter a code.');
    try { navigator.clipboard.writeText(code).then(done, () => say('Select the code above and copy it.')); }
    catch { say('Select the code above and copy it.'); }
  };
  q('[data-a="enter"]').onclick = () => { box.hidden = false; inp.value = ''; say(''); inp.focus(); };
  const use = () => {
    const c = useThemeCode(inp.value);
    if (!c){ say('That code doesn’t look right. Check it was copied whole.'); return; }
    box.hidden = true;
    say('Theme applied.' + offerBack());
    if (after) after();
  };
  /* run each time the custom controls are shown: the offer appears if a theme was put aside meanwhile */
  el.tcRefresh = () => { if (!msg.innerHTML || msg.innerHTML === DEF) say(offerBack().trim()); };
  el.tcRefresh();
  q('[data-a="use"]').onclick = use;
  inp.addEventListener('keydown', ev => { if (ev.key === 'Enter'){ ev.preventDefault(); use(); } });
}
/* lookRow: the Theme finder's two switches side by side, Dark mode and Animation (Settings' first row too, until 8.285), with one
   short hint under them. after(): the page redraws what it keeps of its own (index.html holds its own
   copy of the mode). A theme with one palette shows Dark mode set and greyed. */
function lookRow(el, after){
  if (!el) return;
  if (!el.querySelector('.swrow')){
    el.innerHTML = '<div class="swrow"><button type="button" class="tsw" role="switch" data-k="dark"><span>Dark mode</span><i></i></button>' +
      '<button type="button" class="tsw" role="switch" data-k="fx"><span>Animation</span><i></i></button></div><div class="hint swhint"></div>';
    el.querySelector('[data-k="dark"]').onclick = () => {
      const st = readState(), sk = SKINS.find(x => x.id === st.skin) || {};
      if (sk.both === false || sk.only) return;
      set(LS.mode, st.mode === 'dark' ? 'light' : 'dark'); apply(); lookRow(el); if (after) after();
    };
    el.querySelector('[data-k="fx"]').onclick = () => {
      if (get(LS.motion, 'normal') === 'reduced') return;
      set('tt.fx', fxOn() ? 'off' : 'on'); apply(); lookRow(el); if (after) after();
    };
  }
  const st = readState(), sk = SKINS.find(x => x.id === st.skin) || {}, fixed = sk.both === false || !!sk.only, reduced = get(LS.motion, 'normal') === 'reduced';
  const d = el.querySelector('[data-k="dark"]'), f = el.querySelector('[data-k="fx"]');
  d.setAttribute('aria-checked', String(fixed ? document.documentElement.style.colorScheme === 'dark' : st.mode === 'dark'));
  d.setAttribute('aria-disabled', String(fixed)); d.title = fixed ? 'This theme has one palette' : '';
  f.setAttribute('aria-checked', String(fxOn())); f.setAttribute('aria-disabled', String(reduced));
  const why = fxWhy();
  el.querySelector('.swhint').textContent = fixed && why === 'Animation off saves battery.' ? 'This theme has one palette. ' + why : why;
}
/* why Animation might be off, or not moving: the site's own Reduce motion; the device's (a Mac's or a phone's accessibility
   setting: off by default then, and the switch turns it back on); a moving background that couldn't start here (FX.why,
   set by the scene: a device short of memory or saving data, or graphics that failed). '' when there's nothing to explain */
function fxWhy(){
  const sk = SKINS.find(x => x.id === readState().skin) || {}, why = window.FX && window.FX.why;
  let sysReduced = false; try { sysReduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch {}
  return get(LS.motion, 'normal') === 'reduced' ? 'Animation is off while Reduce motion is on.'
    : sysReduced && !fxOn() ? 'Off because this device is set to reduce motion. Switch it on to see the moving background anyway.'
    : fxOn() && why === 'weak' ? 'This device is set to save data, so the background stays still.'
    : fxOn() && why === 'failed' ? 'This device couldn\u2019t start the moving background, so it stays still.'
    : sk.note || 'Animation off saves battery.';      /* sk.note: a theme that costs more says so (Synthwave) */
}
/* ═══ Settings: the rows both dialogs share (settings.js; the timetable's own in index.html), after the beta's (the owner,
   14 December 2026: "transfer some of the features from the beta page to the main settings page, mainly the cleaner login and
   timetable toggles/buttons, simple dark mode button and profile at the top", and everything else "moved back into their
   subpages"). accountBox: you, your sign-in, your Compass link and sharing. lookRows: dark mode and text size. fxRows:
   Animation, which is in Accessibility now. Layout, Now and Next and Game sounds are only in Display and Accessibility. ═══ */
const stgIcon = n => window.Icon ? window.Icon.svg(n) : '';
const stgRow = (icon, name, right, cls) => '<div class="stgrow ' + cls + '"><span class="stgic" aria-hidden="true">' + stgIcon(icon) + '</span><div class="stgtx"><b>' + name + '</b><small></small></div>' + right + '</div>';
const KEPT_LINK = 'account';                         // tt.compass: the link is with your account, and only the server has it (index.html's KEPT)
const ownName = mail => { const p = String(mail || '').split('@')[0].split('.');
  return p.slice(0, 2).map(w => w.replace(/\d+$/, '').replace(/(^|[-'’])(\w)/g, (m, a, b) => a + b.toUpperCase())).join(' '); };
const ownPic = () => { const u = get('site.pfp', ''); return typeof u === 'string' && /^(https:\/\/\S+|\/api\/prefs\?pic=[\w.-]+)$/i.test(u) ? u : ''; };
const forgetKeys = (...ks) => ks.forEach(k => { try { localStorage.removeItem(k); } catch {} });
/* faces.js and pfp.js, fetched when Settings needs them on a page without them */
const extras = {};
const extra = (file, has) => window[has] ? Promise.resolve() : extras[file] || (extras[file] = new Promise((yes, no) => {
  const s = document.createElement('script'); s.src = file + '?v=' + ASSET_V; s.onload = yes;
  s.onerror = () => { delete extras[file]; no(new Error('Couldn’t reach the server. Check your connection.')); }; document.head.appendChild(s); }));
/* your picture and your card's colour as Networking has them: asked once a tab, the first time Settings is opened signed in */
async function ownCard(mail){
  try { if (sessionStorage.getItem('msc.mycard') === mail) return; sessionStorage.setItem('msc.mycard', mail); } catch { return; }
  try {
    const d = await api('/api/prefs?card=me'); if ((get('tt.creds', null) || {}).email !== mail) return;
    if (d.pfp) set('site.pfp', d.pfp); else forgetKeys('site.pfp');
    if (d.colour) set('site.cardcol', d.colour); else forgetKeys('site.cardcol');
  } catch { try { sessionStorage.removeItem('msc.mycard'); } catch {} }
}
/* whether you share, as the server last said: true, false, or null (not known) */
function tookShare(d){
  if (!hasCreds() || !('sharing' in d)) return;
  set('msc.sharing', d.sharing === true || d.sharing === false ? d.sharing : null);
  if (d.sharing !== true) forgetKeys('msc.free');    // other people's free periods: only while you share
  else { const n = document.querySelector('.sharenote'); if (n) n.remove(); }
}
/* How each of these is done. The timetable page keeps its own copy of all of it, so it passes its own ways (index.html
   renderYou); every other page uses these. Each answers with what went wrong, or nothing. */
const compassCall = body => api('/api/timetable', { method:'POST', body });
const accountWays = {
  signIn(){ location.href = './?signin'; },
  signOut(){
    set('tt.creds', null); forgetKeys('tt.cache', 'tt.compass', 'msc.sharing', 'msc.free', 'site.pfp', 'site.cardcol');
    try { ['msc.people', 'msc.mycard'].forEach(k => sessionStorage.removeItem(k)); } catch {}
    setMod(false); location.reload();
  },
  async link(url){
    const on = hasCreds(), d = await compassCall({ action:'compass', url, keep:on });
    const email = on ? get('tt.creds', {}).email : get('tt.email', '') || '', c = get('tt.cache', null);
    if (on && d.session) set('tt.creds', { email, password:d.session });
    set('tt.compass', on && d.kept === true ? KEPT_LINK : url); tookShare(d);
    delete d.session; delete d.kept; delete d.sharing;
    /* a copy already here is only marked old: the timetable page then reads Compass again and puts the two together (withSaved) */
    if (c && c.payload && (c.email || '') === email) set('tt.cache', { ...c, at:Math.min(+c.at || 0, Date.now() - 7 * 36e5) });
    else set('tt.cache', { email, at:Date.now(), payload:{ ...d, email } });
  },
  async unlink(){
    if (get('tt.compass', '') === KEPT_LINK || get('msc.sharing', null)) await compassCall({ action:'unlink' });      // off the account too; a shared copy goes with it
    forgetKeys('tt.compass'); tookShare({ sharing:false });
  },
  async share(on){
    const link = get('tt.compass', '');
    tookShare(on ? await compassCall({ action:'compass', share:true, ...(link === KEPT_LINK ? {} : { url:link }) }) : (await compassCall({ action:'unshare' }), { sharing:false }));
    if (on && get('msc.sharing', null) !== true) return 'That couldn’t be shared just now. Try again in a minute.';
    set('tt.shareasked', 1);
  }
};
function accountBox(el, own){
  if (!el) return;
  if (!el.stg){
    const ways = Object.assign({}, accountWays, own); let busy = '';
    el.classList.add('stg');
    el.innerHTML = '<div class="stgbox stgme"><button type="button" class="stgpic" aria-label="Change your picture" aria-expanded="false"><img alt="" hidden><span aria-hidden="true"></span><i aria-hidden="true">' + stgIcon('pencil-simple') + '</i></button>' +
        '<div class="stgname"><b></b><small></small></div>' +
        '<div class="stgopen" data-p="pic" hidden><div class="stgline"><button type="button" class="btn primary" data-a="pick">Choose a picture</button><button type="button" class="btn" data-a="drop">Remove picture</button><input type="file" accept="image/*" hidden></div><p class="hint" role="status"></p></div>' +
        '<div class="stgcard" hidden><a class="btn" href="finder.html?edit" data-a="card">Edit card</a></div></div>' +
      '<div class="stgbox">' +
        stgRow('user', '', '<button type="button" class="btn" data-a="sign"></button>', 'r-sign') +
        stgRow('link', 'Compass link', '<button type="button" class="btn" data-a="link" aria-expanded="false"></button>', 'r-link') +
        '<div class="stgopen" data-p="link" hidden><p class="hint">In <a href="https://nbscmanly-nsw.compass.education/" target="_blank" rel="noopener noreferrer">Compass</a>, open the <b>Tools</b> menu and choose <b>Sync My Schedule</b>. Copy the link it gives you and paste it here.</p>' +
          '<form class="stgline"><input type="text" inputmode="url" class="stgin" placeholder="Compass calendar link" aria-label="Compass calendar link" autocomplete="off" autocapitalize="none" spellcheck="false"><button class="btn primary">Save</button></form>' +
          '<p class="hint err" role="alert"></p><div class="crline"><button type="button" class="flinklike danger" data-a="unlink">Remove link</button></div></div>' +
        stgRow('share-network', 'Share with others', '<button type="button" class="tsw bare" role="switch" data-a="share" aria-label="Share with others"><i></i></button>', 'r-share') +
      '</div>';
    const q = s => el.querySelector(s), a = k => q('[data-a="' + k + '"]'), say = (row, t) => { q('.' + row + ' small').textContent = t; };
    const pic = q('.stgpic'), img = pic.querySelector('img'), ini = pic.querySelector('span'), picP = q('[data-p="pic"]'), picN = picP.querySelector('.hint');
    const linkP = q('[data-p="link"]'), linkE = linkP.querySelector('.err'), url = q('.stgin'), file = q('input[type="file"]');
    const open = (p, b, on) => { p.hidden = !on; b.setAttribute('aria-expanded', String(on)); };
    const picNote = (t, err) => { picN.textContent = t; picN.classList.toggle('err', !!err); };
    /* does one of the ways above, the rows saying so meanwhile → what went wrong, or '' */
    const run = async (what, go) => { busy = what; paint(); let err = ''; try { err = await go() || ''; } catch (e){ err = e.message; } busy = ''; paint(); return err; };
    function face(mail){
      const made = mail && window.FACE ? window.FACE(mail, get('site.cardcol', '')) : '', u = (mail && ownPic()) || made;
      if (mail) ini.textContent = u ? '' : ownName(mail).charAt(0); else ini.innerHTML = stgIcon('user');
      img.onerror = () => { if (made && img.getAttribute('src') !== made) img.src = made; else img.hidden = true; };
      img.hidden = !u; if (!u) img.removeAttribute('src'); else if (img.getAttribute('src') !== u) img.src = u;
    }
    function paint(){
      const c = get('tt.creds', null), mail = hasCreds() ? String(c.email) : '', link = get('tt.compass', ''), sharing = get('msc.sharing', null), can = !!(mail && link);
      const staff = document.documentElement.hasAttribute('data-staff');                       // (cards and sharing are for students)
      q('.stgname b').textContent = mail ? ownName(mail) : 'Not signed in'; q('.stgname small').textContent = mail || 'Sign in with your school account';
      pic.disabled = !mail || staff; if (pic.disabled) open(picP, pic, false); face(mail); a('drop').hidden = !ownPic();
      q('.r-sign b').textContent = mail ? 'Signed in' : 'Signed out'; say('r-sign', mail ? 'Your settings are saved with your account' : 'Your settings stay on this device');
      a('sign').textContent = mail ? 'Sign out' : 'Sign in'; a('sign').classList.toggle('primary', !mail);
      say('r-link', busy === 'link' ? 'Reading Compass…' : link === KEPT_LINK ? 'Your Compass calendar, saved with your account' : link ? 'Your Compass calendar, on this device' : schoolSigned() ? 'Optional: link your Compass calendar for room changes as they happen' : 'Not linked');
      a('link').textContent = link ? 'Change' : 'Link'; a('unlink').hidden = a('unlink').parentNode.hidden = !link; linkP.querySelector('.btn').disabled = !!busy;
      q('.r-share').hidden = staff || schoolSigned(); q('.stgcard').hidden = staff || !mail;
      q('.r-link b').textContent = schoolSigned() ? 'Live timetable' : 'Compass link';
      const sw = a('share'); sw.setAttribute('aria-checked', String(can && sharing === true)); sw.disabled = !can || !!busy; sw.setAttribute('aria-disabled', String(sw.disabled));
      say('r-share', busy === 'share' ? 'One moment…' : !mail ? (link ? 'Sign in first' : 'Sign in and link Compass first') : !link ? 'Link Compass first'
        : sharing ? 'Students who share theirs can see your timetable' : 'Share yours to search timetables, compare free periods and play the timetable games');
    }
    pic.onclick = () => { open(picP, pic, picP.hidden); picNote('Any photo works. It shows on your Networking card too.'); if (!picP.hidden) extra('pfp.js', 'PFP').catch(() => {}); };
    a('pick').onclick = () => file.click();
    const picture = async (b, note, go) => {
      b.disabled = true; picNote(note);
      try { await extra('pfp.js', 'PFP'); await go(); open(picP, pic, false); paint(); try { dispatchEvent(new CustomEvent('tt:pic')); } catch {} }      // (Networking draws your card again)
      catch (e){ picNote(e.message, true); } finally { b.disabled = false; }
    };
    file.onchange = () => { const f = file.files[0]; file.value = ''; if (f) picture(a('pick'), 'Making it smaller…', () => window.PFP.send(f)); };
    a('drop').onclick = () => picture(a('drop'), 'Removing it…', () => window.PFP.remove());
    a('sign').onclick = () => hasCreds() ? ways.signOut() : ways.signIn();
    a('link').onclick = () => { open(linkP, a('link'), linkP.hidden); linkE.textContent = ''; url.value = ''; if (!linkP.hidden) url.focus(); };
    linkP.querySelector('form').onsubmit = async ev => {
      ev.preventDefault(); const u = url.value.trim(); linkE.textContent = ''; if (busy) return;
      if (!/^(https|webcals?):\/\//i.test(u)){ linkE.textContent = u ? 'That doesn’t look like a link. Copy the whole link from Compass.' : 'Paste your Compass calendar link first.'; return; }
      const err = await run('link', () => ways.link(u)); linkE.textContent = err; if (!err) open(linkP, a('link'), false);
    };
    a('unlink').onclick = async () => { if (busy) return; const err = await run('unlink', () => ways.unlink()); linkE.textContent = err; if (!err) open(linkP, a('link'), false); };
    a('share').onclick = async () => { if (busy) return; const on = a('share').getAttribute('aria-checked') !== 'true', err = await run('share', () => ways.share(on)); if (err) say('r-share', err); };
    el.stg = () => {
      open(picP, pic, false); open(linkP, a('link'), false); paint();
      if (hasCreds() && !pic.disabled) Promise.all([extra('faces.js', 'FACE'), ownCard(get('tt.creds', {}).email)]).then(paint, () => {});
    };
  }
  el.stg();
}
/* dark mode: off, on, or as the device is (tt.mode: light, dark, auto), and the text size. after(): the page reads again
   what it keeps of its own (the timetable has a copy of both) */
function lookRows(el, after){
  if (!el) return;
  if (!el.stg){
    el.stg = true; el.classList.add('stg');
    el.innerHTML = '<div class="stgbox">' +
      stgRow('moon', 'Dark mode', '<div class="modes stgmodes" role="group" aria-label="Dark mode">' + [['light', 'Off'], ['auto', 'Auto'], ['dark', 'On']].map(([v, l]) => '<button type="button" data-v="' + v + '">' + l + '</button>').join('') + '</div>', 'r-dark') +
      stgRow('text-aa', 'Text size', '<div class="custrow stgrange"><input type="range" min="80" max="150" step="5" aria-label="Text size"><b></b></div>', 'r-text') + '</div>';
    el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { set(LS.mode, b.dataset.v); apply(); lookRows(el, after); if (after) after(); });
    el.querySelector('input').addEventListener('input', ev => { set(LS.textScale, +ev.target.value / 100); apply(); lookRows(el, after); if (after) after(); });
  }
  const sk = SKINS.find(x => x.id === readState().skin) || {}, fixed = sk.both === false || !!sk.only, m = modeSet(), ts = Math.round((+get(LS.textScale, 1) || 1) * 100);
  el.querySelectorAll('[data-v]').forEach(b => { b.setAttribute('aria-pressed', String(!fixed && b.dataset.v === m)); b.disabled = fixed; });
  el.querySelector('.r-dark small').textContent = fixed ? 'This theme has one palette' : m === 'dark' ? 'Always dark' : m === 'light' ? 'Always light' : 'Follows your device';
  el.querySelector('input').value = ts; el.querySelector('.stgrange b').textContent = ts + '%';
}
/* Animation (moving backgrounds and page changes) and, with Glass on, its background: in Accessibility, under Reduce motion */
function fxRows(el){
  if (!el) return;
  const row = (k, name, why) => '<div class="custrow"><span>' + name + '<small class="hint">' + why + '</small></span><input type="checkbox" class="sw" data-k="' + k + '" aria-label="' + name + '"></div>';
  el.innerHTML = row('fx', 'Animation', fxWhy()) + (readState().skin === 'glass' ? row('glass', 'Moving background in Glass', 'Uses a little more battery.') : '') +
    (readState().skin === 'liminal' ? row('footage', 'Found footage', 'Liminal\u2019s Home as an old camcorder would have it: grain, scan lines, the date.') + row('hum', 'Buzzing lights', 'The sound of the lights in Liminal. Quiet, and only on Home.') : '');
  const f = el.querySelector('[data-k="fx"]'), g = el.querySelector('[data-k="glass"]');
  f.checked = fxOn(); f.disabled = get(LS.motion, 'normal') === 'reduced'; f.onchange = () => { set('tt.fx', f.checked ? 'on' : 'off'); apply(); fxRows(el); };
  for (const k of ['footage', 'hum']){ const b = el.querySelector('[data-k="' + k + '"]'); if (b){ b.checked = get('tt.' + k, '') === 'on'; b.onchange = () => { set('tt.' + k, b.checked ? 'on' : ''); apply(); }; } }
  if (g){ g.checked = get('tt.glassanim', '') === 'on'; g.onchange = () => { set('tt.glassanim', g.checked ? 'on' : ''); apply(); }; }
}
/* fxButtons: the old On / Off pair (a .modes holder with data-v buttons). Nothing calls it now; kept so an old page can't break. */
function fxButtons(el, hint){
  if (!el) return;
  const paint = () => { [...el.children].forEach(b => b.setAttribute('aria-pressed', String((b.dataset.v === 'on') === fxOn()))); if (hint) hint.textContent = 'Animation off saves battery.'; };
  [...el.children].forEach(b => b.onclick = () => { set('tt.fx', b.dataset.v); apply(); paint(); });
  paint();
}
/* origBox: Settings → Original themes. The themes as they were before they were rebuilt, behind one
   quiet row under every theme (skinPicker shows it while every theme is shown, or while an original is
   on) that opens to a tile each (its two main colours and its name). Open while one of them is on, with
   a button back to the theme that was on before it. after(): redraw the dialog. */
const ORIG_SW ={ 'o-paper':['#f7f3e8', '#c2571f'], 'o-swiss':['#ffffff', '#e8112d'], 'o-brutal':['#ffe94a', '#0047ff'], 'o-scifi':['#04070d', '#00e5ff'],
                  'o-terminal':['#05080a', '#39ff9e'], 'o-blueprint':['#07223d', '#7ff0ff'], newsprint:['#f4f1e8', '#8c1c13'], retro:['#008080', '#d4d0c8'] };
let origOpen = null;                                 // null: open only while an original is on
function origBox(el, after){
  if (!el) return;
  const cur = readState().skin, legacy = SKINS.filter(s => s.legacy), on = legacy.find(s => s.id === cur);
  const open = origOpen === null ? !!on : origOpen;
  const prevId = get('tt.skin_prev', ''), prev = SKINS.find(s => s.id === prevId && !s.legacy) || SKINS.find(s => s.id === cur.replace(/^o-/, '') && !s.legacy) || SKINS[0];
  el.classList.toggle('open', open);
  el.innerHTML = '<button type="button" class="orighd" aria-expanded="' + open + '"><b>Original themes</b><span>' + (on ? on.name + ', as it was' : 'as they were before the rebuild') + '</span>' +
      '<svg viewBox="0 0 256 256" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="26" stroke-linecap="round" stroke-linejoin="round" d="M96 48l80 80-80 80"/></svg></button>' +
    (open ? '<div class="origgrid">' + legacy.map(s => { const c = ORIG_SW[s.id] || ['#888', '#444'];
      return '<button type="button" class="origtile" data-o="' + s.id + '" aria-pressed="' + (s.id === cur) + '"><i style="background:linear-gradient(135deg,' + c[0] + ' 0 58%,' + c[1] + ' 58%)"></i><span>' + s.name + '</span></button>'; }).join('') + '</div>' +
      (on ? '<button type="button" class="btn origback" data-o="' + prev.id + '">Back to ' + prev.name + '</button>' : '') : '');
  el.querySelector('.orighd').onclick = () => { origOpen = !open; origBox(el, after); };
  el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
    if (!on) set('tt.skin_prev', cur);                        // where "Back" leads
    set(LS.skin, b.dataset.o); apply(); if (after) after(); });
}
/* a theme's name as Settings shows it: one theme has another name in dark mode */
const skinName = s => (s.darkName && document.documentElement.getAttribute('data-mode') === 'dark') ? s.darkName : s.name;
/* skinPicker: Settings → Appearance, in both dialogs (settings.js, index.html). field: the .field holding the
   <label>, the .skins grid and the .origrow box. Folded (the default once a theme has been picked) the grid is
   one row of pictures: the theme that's on, two of the newer ones, and a tile that opens every theme, with four
   more in miniature on it. (Folded to the heading alone, people missed the new themes and opened the originals'
   row under it instead.) Open, it's every theme and a Fewer tile, then the originals' quiet row, which also
   shows while an original is on. The heading folds it too. after(): a theme was picked (saved and on by then);
   the page redraws what it keeps of its own. */
const SHOWCASE = ['aero', 'y2k', 'vapor', 'scifi', 'softclub', 'deco', 'maximal', 'skeuo', 'paper', 'brutal', 'editorial', 'swiss', 'studio', 'blueprint', 'terminal', 'glass', 'classic', 'plain', 'custom'];
const caret = d => '<svg viewBox="0 0 256 256" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="24" stroke-linecap="round" stroke-linejoin="round" d="' + d + '"/></svg>';
let pickerAt = null;                                 // the picker last drawn, drawn again when the look changes (names differ in dark mode)
const FINDER = true;                                 // Settings points to the Theme finder instead of holding every theme
function skinPicker(field, after){
  if (!field) return;
  const grid = field.querySelector('.skins'), lab = field.querySelector('label'), orow = field.querySelector('.origrow');
  if (!grid || !lab) return;
  pickerAt = { field, after };
  const again = () => skinPicker(field, after);
  const folded = !!get('tt.skinsfold', localStorage.getItem(LS.skin) !== null ? 1 : 0);      /* folded unless asked otherwise, once a theme has been picked */
  const fold = v => { set('tt.skinsfold', v ? 1 : 0); again(); };
  let hd = lab.querySelector('.skhd');
  if (!hd){ lab.innerHTML = '<button type="button" class="skhd"><span>Appearance</span>' + caret('M208 96l-80 80-80-80') + '</button>'; hd = lab.querySelector('.skhd'); }
  hd.onclick = ev => { ev.preventDefault(); fold(!folded); };
  hd.setAttribute('aria-expanded', String(!folded)); hd.title = folded ? 'Show every theme' : 'Show fewer';
  const cur = readState().skin, all = SKINS.filter(s => !s.legacy && !s.secret && !s.mod), on = SKINS.find(s => s.id === cur && !s.legacy && !s.secret);
  const back = grid.contains(document.activeElement) ? document.activeElement.getAttribute('data-sk') : null;
  const tile = s => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'skinbtn'; b.setAttribute('data-sk', s.id); b.setAttribute('aria-pressed', String(s.id === cur));
    b.innerHTML = '<span class="sw" style="background:' + s.swatch + (s.border ? ';box-shadow:inset 0 0 0 1px ' + s.border : '') + '"></span>' +
                  '<span class="nm">' + skinName(s) + '</span>';
    b.onclick = () => { set(LS.skin, s.id); apply(); if (after) after(); };
    return b;
  };
  const more = (key, cls, sw, name, title, go) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'skinbtn more'; b.setAttribute('data-sk', key); b.title = title;
    b.innerHTML = '<span class="sw ' + cls + '">' + sw + '</span><span class="nm">' + name + '</span>';
    b.onclick = go;
    return b;
  };
  /* Every theme lives in the Theme finder (themes.html) now: Settings shows the one that's on and a way
     there. (The grid below is kept, unused, in case it's wanted back: set FINDER to false.) */
  if (FINDER){
    lab.textContent = 'Appearance';
    const s = SKINS.find(x => x.id === cur) || SKINS[0], mini = SHOWCASE.map(id => all.find(x => x.id === id)).filter(x => x && x !== s).slice(0, 4);
    grid.hidden = false; grid.classList.remove('peek'); grid.classList.add('skinnow');
    grid.innerHTML = '<a class="skinbtn" href="themes.html" aria-pressed="true" title="Your theme. Open the Theme finder to change it">' +
        '<span class="sw" style="background:' + s.swatch + (s.border ? ';box-shadow:inset 0 0 0 1px ' + s.border : '') + '"></span>' +
        '<span class="nm">' + skinName(s) + (s.legacy ? ' (original)' : '') + '</span></a>' +
      '<a class="skinbtn more" href="themes.html" title="Every theme, with a preview before you pick">' +
        '<span class="sw mos">' + mini.map(x => '<i style="background:' + x.swatch + '"></i>').join('') + '</span><span class="nm">Theme finder</span></a>';
    let sn = field.querySelector('.secretnote');
    const secret = SKINS.find(x => x.secret && x.id === cur);
    if (secret){ if (!sn){ sn = document.createElement('p'); sn.className = 'hint secretnote'; grid.after(sn); }
      sn.textContent = secret.name + ' is on. ' + (secret.back || 'Type “saul” in any box to go back, or pick a theme in the Theme finder.'); }
    else if (sn) sn.remove();
    if (orow){ orow.hidden = true; orow.innerHTML = ''; }
    return;
  }
  grid.hidden = false; grid.innerHTML = ''; grid.classList.toggle('peek', folded);
  if (folded){
    const rest = SHOWCASE.map(id => all.find(s => s.id === id)).filter(s => s && s !== on);
    const shown = (on ? [on] : []).concat(rest).slice(0, 3);      // (a phone has room for two of them: theme.css hides the third)
    shown.forEach(s => grid.appendChild(tile(s)));
    const mini = rest.filter(s => shown.indexOf(s) < 0).slice(0, 4);
    grid.appendChild(more('more', 'mos', mini.map(s => '<i style="background:' + s.swatch + '"></i>').join(''), 'All ' + all.length + ' themes', 'Show every theme', () => fold(false)));
  } else {
    all.forEach(s => grid.appendChild(tile(s)));
    grid.appendChild(more('fewer', 'plus', caret('M48 160l80-80 80 80'), 'Fewer', 'Show fewer', () => fold(true)));
  }
  if (back){                                         // keep the keyboard's place across the redraw
    const want = back === 'fewer' ? 'more' : back === 'more' ? '' : back;
    const t = (want && grid.querySelector('[data-sk="' + want + '"]')) || grid.querySelector('[data-sk]');
    if (t) try { t.focus({ preventScroll:true }); } catch {}
  }
  /* the secret one (Better Call Saul) isn't a tile: a line says it's on, and how to go back */
  let sn = field.querySelector('.secretnote');
  const secret = SKINS.find(s => s.secret && s.id === cur);
  if (secret){ if (!sn){ sn = document.createElement('p'); sn.className = 'hint secretnote'; grid.after(sn); }
    sn.textContent = secret.name + ' is on. ' + (secret.back || 'Type “saul” in any box to go back, or pick a theme.'); }
  else if (sn) sn.remove();
  if (orow){
    orow.hidden = folded && !SKINS.some(s => s.legacy && s.id === cur);
    if (orow.hidden) orow.innerHTML = ''; else origBox(orow, after);
  }
}
addEventListener('tt:look', () => { const p = pickerAt; if (p && p.field.isConnected && p.field.closest('dialog[open]')) skinPicker(p.field, p.after); });
/* skinFold: the old Appearance heading (the grid folded away to the heading alone, which named the
   theme). The dialogs use skinPicker now; kept so an old page can't break. */
function skinFold(field){
  if (!field) return;
  const grid = field.querySelector('.skins'), lab = field.querySelector('label'); if (!grid || !lab) return;
  let hd = lab.querySelector('.skhd');
  if (!hd){
    lab.innerHTML = '<button type="button" class="skhd"><span>Appearance</span>' +
      '<svg viewBox="0 0 256 256" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="26" stroke-linecap="round" stroke-linejoin="round" d="M208 96l-80 80-80-80"/></svg><em class="sknow"></em></button>';
    hd = lab.querySelector('.skhd');
    hd.onclick = ev => { ev.preventDefault(); set('tt.skinsfold', hd.getAttribute('aria-expanded') === 'true' ? 1 : 0); skinFold(field); };
  }
  const folded = !!get('tt.skinsfold', localStorage.getItem(LS.skin) !== null ? 1 : 0), cur = SKINS.find(s => s.id === readState().skin);      /* folded unless asked otherwise, once a theme has been picked */
  hd.setAttribute('aria-expanded', String(!folded)); hd.title = folded ? 'Show the themes' : 'Hide the themes';
  grid.hidden = folded;
  hd.querySelector('.sknow').textContent = cur ? skinName(cur) + (cur.legacy ? ' (original)' : '') : '';
}
/* iconButtons: Display's Icon colour and Icon style rows (.modes holders with
   data-v buttons: auto, then the overrides) */
function iconButtons(colEl, styEl){
  const paint = () => {
    const c = iconChoice();
    if (colEl) [...colEl.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === c.colour)));
    if (styEl) [...styEl.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === c.style)));
  };
  if (colEl) [...colEl.children].forEach(b => b.onclick = () => { set('tt.iconcolour', b.dataset.v); apply(); paint(); });
  if (styEl) [...styEl.children].forEach(b => b.onclick = () => { set('tt.iconstyle', b.dataset.v); apply(); paint(); });
  paint();
}

/* Arriving from another page of the site by a link: fx.js left a note as it
   went (sessionStorage tt.nav), so this page can start under the theme's
   cover and play the way in. */
let nav = null;
try {
  const raw = sessionStorage.getItem('tt.nav');
  if (raw){ sessionStorage.removeItem('tt.nav'); const n = JSON.parse(raw); if (n && Date.now() - n.t < 6000) nav = n; }
} catch {}

/* Once, for anyone who was here before the themes were rebuilt (November 2026):
   a small note saying where the old ones are, and, if the theme they wear was
   one of the rebuilt ones, a button to keep the original. Closing it is kept
   with the account (tt.themes2_note). Someone new never sees it. */
function themesNotice(){
  try {
    if (get('tt.themes2_note', 0)) return;
    const had = ['tt.skin', 'tt.creds', 'tt.email', 'tt.cache', 'tt.mode'].some(k => localStorage.getItem(k) !== null);
    if (!had || Date.now() > Date.parse('2027-03-01T00:00:00')){ set('tt.themes2_note', 1); return; }
    if (!document.querySelector('.wrap') || document.querySelector('.ttnote')) return;
    const orig = { paper:'o-paper', swiss:'o-swiss', brutal:'o-brutal', scifi:'o-scifi', terminal:'o-terminal', blueprint:'o-blueprint' }[readState().skin];
    const name = orig ? (SKINS.find(k => k.id === orig) || {}).name : '';
    const n = document.createElement('div'); n.className = 'ttnote'; n.setAttribute('role', 'status');
    n.innerHTML = '<p><b>' + (orig ? name + ' has been rebuilt.' : 'The themes have been rebuilt.') + '</b> ' +
      (orig ? 'The original is' : 'The originals are') + ' still here: Settings → All themes → Original themes.</p>' +
      '<div class="ttnotebtns">' + (orig ? '<button type="button" class="btn" data-a="old">Keep the original</button>' : '') + '<button type="button" class="btn primary" data-a="ok">Got it</button></div>';
    const done = () => { set('tt.themes2_note', 1); n.classList.add('out'); setTimeout(() => n.remove(), 280); };
    n.querySelector('[data-a="ok"]').onclick = done;
    const o = n.querySelector('[data-a="old"]');
    if (o) o.onclick = () => { set(LS.skin, orig); set('tt.themes2_note', 1); flushPush(true); setTimeout(() => location.reload(), 120); };
    document.body.appendChild(n);
  } catch {}
}
{ const later = () => setTimeout(themesNotice, 1500);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', later, { once:true }); else later(); }

/* ── a secret, asked for by students: type "saul" in any box and the site turns into
   Better Call Saul (skins/saul.css); type it again and the theme you had comes back.
   Only a box holding just "saul" counts (so a name that starts with it doesn't), once
   you stop typing for a moment or press Enter, and never a password box. The page is
   told (tt:skin) so one that keeps its own copy of the look (the timetable) follows. */
(function(){
  if (PREVIEW) return;
  let timer = 0, last = 0;
  const flip = el => {
    if (!el || !/^(INPUT|TEXTAREA)$/.test(el.tagName) || el.type === 'password') return;
    if (String(el.value || '').trim().toLowerCase() !== 'saul' || Date.now() - last < 1500) return;
    last = Date.now();
    const st = readState(), on = st.skin === 'saul';
    if (on) set(LS.skin, SKIN_IDS.includes(get('tt.skin_presaul', '')) && get('tt.skin_presaul', '') !== 'saul' ? get('tt.skin_presaul', '') : 'plain');
    else { set('tt.skin_presaul', st.skin); set(LS.skin, 'saul'); }
    apply();
    try { dispatchEvent(new CustomEvent('tt:skin')); } catch {}
    const n = document.createElement('div');
    n.className = 'saulnote'; n.setAttribute('role', 'status');
    n.textContent = on ? 'Back to your theme.' : 'S’all good, man. Type “saul” again to go back.';
    document.body.appendChild(n);
    setTimeout(() => n.remove(), 3600);
  };
  document.addEventListener('input', e => { clearTimeout(timer); const el = e.target; timer = setTimeout(() => flip(el), 700); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Enter'){ clearTimeout(timer); flip(e.target); } }, true);
})();

/* ── EDinburgh (SKINS 'ed') ──
   edinburgh(): the timetable page calls it when someone switches to Ed's timetable. edImg(): his photo, fetched once
   for a signed-in person and kept on the device (msc.edimg), so every page paints it from the start; until it's there
   (or if the server has none) the page is plain Edinburgh. */
/* (its constants are inside: apply() runs before this part of the file has been read) */
function edImg(on){
  const ED_KEY = 'msc.edimg', ED_RX = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/, root = document.documentElement;
  if (!on){ root.removeAttribute('data-edimg'); root.style.removeProperty('--ed-img'); return; }
  const use = s => { root.style.setProperty('--ed-img', 'url("' + s + '")'); root.setAttribute('data-edimg', ''); };
  let src = ''; try { src = localStorage.getItem(ED_KEY) || ''; } catch {}
  if (ED_RX.test(src)){ use(src); return; }
  if (edImg.asked) return;
  edImg.asked = true;
  setTimeout(() => api('/api/leaderboard', { params:{ edphoto:1 } }).then(d => {
    if (!d || !ED_RX.test(d.img || '')) return;
    try { localStorage.setItem(ED_KEY, d.img); } catch {}
    if (readState().skin === 'ed') use(d.img);
  }).catch(() => {}), 0);
}
/* on: switch to it (remembering the theme you had); on === false: leaving Ed's timetable puts that theme back (the owner,
   24 November: "the EDinburgh easter egg should go away whenever you leave eds timetable") */
function edinburgh(on){
  if (PREVIEW) return;
  if (on === false){
    if (readState().skin !== 'ed') return;
    const prev = get('tt.skin_preed', '');
    set(LS.skin, prev && prev !== 'ed' && SKIN_IDS.includes(prev) ? prev : 'plain');
    apply();
    try { dispatchEvent(new CustomEvent('tt:skin')); } catch {}
    return;
  }
  if (readState().skin === 'ed') return;
  set('tt.skin_preed', readState().skin);
  set(LS.skin, 'ed');
  apply();
  try { dispatchEvent(new CustomEvent('tt:skin')); } catch {}
  const n = document.createElement('div');
  n.className = 'saulnote'; n.setAttribute('role', 'status');
  n.textContent = 'Welcome to EDinburgh.';
  document.body.appendChild(n);
  setTimeout(() => n.remove(), 4200);
}

/* the Theme finder switching what its frame shows (see PREVIEW) */
if (PREVIEW){
  document.documentElement.setAttribute('data-preview', '');
  /* a look, not a visit: it scrolls, but nothing in it can be pressed or sent */
  const stop = e => { e.preventDefault(); e.stopPropagation(); };
  ['click', 'submit', 'auxclick', 'contextmenu'].forEach(t => document.addEventListener(t, stop, true));
  addEventListener('message', e => {
    if (e.origin !== location.origin || e.source !== window.parent) return;
    const d = e.data || {};
    if (!d.ttpreview || SKIN_IDS.indexOf(d.ttpreview) === -1) return;
    PREVIEW.skin = d.ttpreview; PREVIEW.mode = d.mode === 'dark' || d.mode === 'light' ? d.mode : null;
    apply();
    try { dispatchEvent(new CustomEvent('tt:skin')); } catch {}       // a page that keeps its own copy of the look follows
  });
}

/* Cities Collection: the city's own time in the header, under the site's name, like the caption on a
   postcard: its name as it writes it and the time there, the way it's written there (21:43 in Tokyo,
   下午9:43 in Hong Kong, 9:43 pm in Sydney). Ticks every 20 seconds; gone with any other theme. */
let cityTimer = 0;
function cityClock(){
  try {
    /* (EDinburgh draws as Edinburgh but its clock says EDinburgh: its own entry) */
    const sk = SKINS.find(s => s.id === (document.documentElement.hasAttribute('data-ed') ? 'ed' : document.documentElement.getAttribute('data-city'))), c = sk && sk.city;
    document.querySelectorAll('.cityclock').forEach(e => { if (!c || e.dataset.clock !== sk.id) e.remove(); });
    clearInterval(cityTimer); cityTimer = 0;
    if (!c || !document.body) return;
    const host = document.querySelector('.hubbar .hubid, .pagehead .phtitle, .topbar .brand');
    if (!host) return;
    let el = host.querySelector('.cityclock');
    if (!el){
      el = document.createElement('div'); el.className = 'cityclock'; el.dataset.clock = sk.id;
      const at = host.querySelector('.eyebrow, .sitename');
      if (at) at.after(el); else host.prepend(el);
    }
    const fmt = new Intl.DateTimeFormat(c.locale, { timeZone:c.tz, hour:'numeric', minute:'2-digit' });
    const tick = () => { const t = fmt.format(new Date());
      el.innerHTML = '<b lang="' + c.locale + '">' + c.local + '</b><span>' + t + '</span>';
      el.setAttribute('aria-label', 'In ' + sk.name + ' it is ' + t); };
    tick(); cityTimer = setInterval(tick, 20000);
  } catch {}
}
addEventListener('tt:look', cityClock);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', cityClock, { once:true }); else cityClock();

/* Better Call Saul used to put a smooth video of Saul behind the page; it's the small, crunchy GIF
   everywhere now, all in skins/saul.css. This only tidies away a video an older copy of the page left. */
function saulBg(){
  const v = document.querySelector('video.saulbg');
  if (v) v.remove();
}
addEventListener('tt:look', saulBg);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', saulBg, { once:true }); else saulBg();

/* Better Call Saul's theme tune (audio/saul.mp3), looping for as long as the theme is on. Browsers
   only let sound start after a click or key, so if it's blocked it starts on the first one. Opening
   another page carries on from where it was (sessionStorage). Off the moment the theme changes. */
const saulTune = { a:null, wait:false };
function saulMusic(){
  const on = document.documentElement.getAttribute('data-skin') === 'saul';
  const T = saulTune;
  if (!on){ if (T.a){ T.a.pause(); T.a = null; } try { sessionStorage.removeItem('tt.saul_t'); } catch {} return; }
  if (!T.a){
    T.a = new Audio('/audio/saul.mp3?v=' + ASSET_V);
    T.a.loop = true; T.a.volume = .5;
    try { const t = +sessionStorage.getItem('tt.saul_t'); if (t > 0) T.a.currentTime = t; } catch {}
  }
  const go = () => { if (!T.a || !T.a.paused) return; T.a.play().catch(() => {
    if (T.wait) return; T.wait = true;
    const kick = () => { T.wait = false; removeEventListener('pointerdown', kick, true); removeEventListener('keydown', kick, true); go(); };
    addEventListener('pointerdown', kick, true); addEventListener('keydown', kick, true);
  }); };
  go();
}
/* Saul is every surface: anything the page draws with a solid background (a panel, a card, a button, a
   bar, the poll's rows, the lobby, drawn now or later) gets .sg, and skins/saul.css puts him on it.
   Game boards and switches keep their colours (they'd stop working), and so does anything tiny. */
const SG_SKIP = '.stage *,[class*="board"] *,[class*="board"],canvas,img,video,svg,iframe,input[type=checkbox],input[type=radio],input[type=range],.sw,.tsw i';
let sgObs = null, sgQ = new Set(), sgRaf = 0;
function sgMark(root){
  if (!root || root.nodeType !== 1) return;
  const els = [root, ...root.querySelectorAll('*')];
  for (const el of els){
    if (el === document.body || el.classList.contains('sg') || el.closest('head')) continue;
    if (el.matches(SG_SKIP)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.position === 'fixed' && el.getBoundingClientRect().width >= innerWidth - 2) continue;
    const m = /rgba?\(([^)]+)\)/.exec(cs.backgroundColor), a = m ? (m[1].split(',')[3] === undefined ? 1 : +m[1].split(',')[3]) : 0;
    const grad = cs.backgroundImage.includes('gradient') && !cs.backgroundImage.includes('saul');
    if (a < .25 && !grad) continue;
    if (cs.backgroundImage.includes('saul')) continue;
    if (el.offsetWidth < 16 || el.offsetHeight < 16) continue;
    el.classList.add('sg');
  }
}
function saulSurfaces(){
  const on = document.documentElement.getAttribute('data-skin') === 'saul';
  if (!on){ if (sgObs){ sgObs.disconnect(); sgObs = null; } return; }
  if (!document.body) return;
  /* after the skin's stylesheet has applied, so the colours read are Saul's */
  setTimeout(() => sgMark(document.body), 400);
  if (sgObs) return;
  sgObs = new MutationObserver(list => {
    for (const r of list) for (const n of r.addedNodes) if (n.nodeType === 1) sgQ.add(n);
    if (!sgRaf) sgRaf = requestAnimationFrame(() => { sgRaf = 0; const q = [...sgQ]; sgQ.clear(); q.forEach(n => n.isConnected && sgMark(n)); });
  });
  sgObs.observe(document.body, { childList:true, subtree:true });
}
addEventListener('tt:look', saulSurfaces);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', saulSurfaces, { once:true }); else saulSurfaces();
addEventListener('load', () => saulSurfaces());
addEventListener('pagehide', () => { try { if (saulTune.a) sessionStorage.setItem('tt.saul_t', saulTune.a.currentTime); } catch {} });
addEventListener('tt:look', saulMusic);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', saulMusic, { once:true }); else saulMusic();

/* ── replies from the moderators (api/_notice.js): an answer to something you sent (an idea, a poll
   idea, a name change) shows on the next page you open, signed "MSC Unofficial" (never a moderator's
   name), with what it answers under it, until you close it. Asked for at most every three minutes. */
(function(){
  if (PREVIEW) return;
  const show = list => {
    const n = document.createElement('div');
    n.className = 'mscnote'; n.setAttribute('role', 'alertdialog'); n.setAttribute('aria-labelledby', 'mscnoteh');
    const e = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
    n.innerHTML = '<p class="mscnoteh" id="mscnoteh">A message from MSC Unofficial</p>' +
      list.map(x => '<div class="mscnoteb">' + (x.about ? '<p class="mscnotea">' + e(x.about) + '</p>' : '') + '<p>' + e(x.body) + '</p></div>').join('') +
      '<button type="button" class="btn primary">Got it</button>';
    document.body.appendChild(n);
    const b = n.querySelector('button');
    b.onclick = () => { n.remove(); api('/api/forum', { method:'POST', body:{ action:'noticeread', ids:list.map(x => x.id) } }).catch(() => {}); };
    try { b.focus({ preventScroll:true }); } catch {}
  };
  const run = async () => {
    try {
      if (!hasCreds() || /[?&]pollpreview=/.test(location.search)) return;
      const k = 'tt.noticeat', last = +(sessionStorage.getItem(k) || 0);
      if (Date.now() - last < 180000) return;
      sessionStorage.setItem(k, String(Date.now()));
      const d = await api('/api/forum', { params:{ notices:1 } });
      if (d && d.notices && d.notices.length) show(d.notices);
    } catch {}
  };
  const later = () => setTimeout(run, 2500);           // after the page has settled (and Home's own shows)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', later, { once:true }); else later();
})();

/* paint immediately so there is no flash of the wrong theme */
apply();

/* fx.js: the moving backgrounds and the page transitions. Arriving by a link
   with Animation on, it's loaded at once (before the first paint) so the cover
   is seamless; otherwise in its own time. */
(function(){
  const src = '/fx.js?v=' + ASSET_V, cs = document.currentScript, root = document.documentElement;
  const sync = document.readyState === 'loading' && cs && !cs.async && !cs.defer;
  if (nav && nav.vt && document.getElementById('tt-vt') && sync){
    document.write('<script src="' + src + '"><\/script>');      // a view transition shows the way in: nothing to hide
  } else if (nav && fxOn() && sync){
    root.classList.add('fx-in');
    setTimeout(() => root.classList.remove('fx-in'), 1600);      // should fx.js never arrive, the page still shows
    document.write('<script src="' + src + '"><\/script>');
  } else if (document.getElementById('tt-vt') && sync){
    document.write('<script src="' + src + '"><\/script>');      // (back and forward get the view transition too, so fx.js must be here for it)
  } else {
    const sc = document.createElement('script'); sc.src = src; sc.async = true;
    (document.head || root).appendChild(sc);
  }
})();

/* a change made in another tab should follow here too */
addEventListener('storage', ev => { if (ev.key && ev.key.startsWith('tt.')) apply(); });
/* the tile layout: always the even grid now (the gallery option was removed).
   Kept as a function so older code that asks still gets an answer. */
const layout = () => 'classic';
addEventListener('storage', ev => { if (ev.key === 'tt.layout') dispatchEvent(new CustomEvent('tt:layout')); });

/* ── shared API helper (used by the games page's Guess-Who) ──────────── */
const API_ENDPOINT = '/api/timetable';
const EMAIL_DOMAIN = 'education.nsw.gov.au';
function apiHeaders(){
  const h = { Accept:'application/json' };
  const c = get('tt.creds', null);
  if (c && c.email && c.password){
    h['X-School-Email'] = c.email;
    h['X-School-Password'] = c.password;
  }
  return h;
}
/* Since the school moved to Compass your timetable is read on the timetable page and kept on this device, so asking for
   your own is answered from there. Class lists and other people's timetables have no source: the first "no" is
   remembered for the page, so a game doesn't ask once for every class. */
let noLists = null;
async function apiGet(params){
  const bare = s => String(s || '').toLowerCase().split('@')[0], asks = k => params && params[k] !== undefined;
  if (!['class', 'group', 'find', 'free', 'diag'].some(asks)){
    const c = get('tt.cache', null), mine = bare(myEmail());
    if (c && c.payload && mine && bare(c.email) === mine && (!asks('email') || bare(params.email) === mine)) return c.payload;
  }
  if (asks('class') && noLists) throw noLists;
  const u = new URL(API_ENDPOINT, location.href);
  for (const k in params) u.searchParams.set(k, params[k]);
  const url = u.origin === location.origin ? u.pathname + u.search : u.toString();
  const res = await fetch(url, { headers: apiHeaders(), cache:'no-store' });
  const data = await res.json().catch(() => null);
  if (!res.ok){
    const err = new Error((data && data.error) || (res.status + ' ' + res.statusText)); err.hint = data && data.hint;
    if (err.hint === 'share') tookShare({ sharing:false });
    if (asks('class') && (res.status === 503 || err.hint === 'share')) noLists = err;
    throw err;
  }
  return data;
}
/* generic call to any /api/* route with the school-login headers attached.
   api('/api/daily'), api('/api/daily', { method:'POST', body:{guess} }). */
async function api(path, opts){
  opts = opts || {};
  const u = new URL(path, location.href);
  if (opts.params) for (const k in opts.params) u.searchParams.set(k, opts.params[k]);
  const url = u.origin === location.origin ? u.pathname + u.search : u.toString();
  const headers = Object.assign({}, apiHeaders());
  const init = { method: opts.method || 'GET', headers, cache: 'no-store' };
  if (opts.body !== undefined){ headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
  /* never hang for ever: give up after 70 s (the server's own limit is 60) */
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), opts.timeout || 70000) : null;
  if (ctl) init.signal = ctl.signal;
  let res;
  try { res = await fetch(url, init); }
  catch (e){
    throw new Error(e && e.name === 'AbortError' ? 'The server took too long to answer. Try again in a moment.'
                                                 : 'Couldn’t reach the server. Check your connection and try again.');
  } finally { if (timer) clearTimeout(timer); }
  const data = await res.json().catch(() => null);
  if (!res.ok){
    const err = new Error((data && data.error) || (res.status === 504 ? 'The server took too long to answer. Try again in a moment.' : res.status + ' ' + res.statusText));
    if (data && data.hint === 'share') tookShare({ sharing:false });
    err.status = res.status; err.data = data;          // e.g. data.banned: a moderator's ban, so the page can stop trying
    throw err;
  }
  return data;
}
/* Site settings and whether you're a moderator (/api/leaderboard?settings=1). Every page wants them, so they're asked
   once a page and remembered in this tab for 10 minutes (sessionStorage, for whoever is signed in), so going from page to
   page doesn't call the server each time: on 24 November 2026 this one call was most of /api/leaderboard's 3.9K a day, the
   site's largest use of server time. The server still checks every moderator action. forgetSite(): after a moderator
   changes a setting, so the next read is fresh. */
const SITE_KEY = 'msc.site', SITE_TTL = 10 * 60e3;
let siteP = null;
function siteCfg(){
  if (siteP) return siteP;
  const who = String(myEmail() || '').toLowerCase();
  try {
    const c = JSON.parse(sessionStorage.getItem(SITE_KEY) || 'null');
    /* (a copy from before 25 November 2026 has no year/staff: fetched again) */
    if (c && c.d && 'staff' in c.d && 'usage' in c.d && c.who === who && Date.now() - c.at < SITE_TTL && Date.now() >= c.at) return (siteP = Promise.resolve(c.d).then(d => (keepWho(who, d), d)));
  } catch {}
  siteP = api('/api/leaderboard', { params:{ settings:1 } }).then(d => {
    try { if (d) sessionStorage.setItem(SITE_KEY, JSON.stringify({ who, at: Date.now(), d })); } catch {}
    keepWho(who, d);
    if (d && typeof d.sharing === 'boolean') tookShare(d);       // (only when just asked: a remembered answer may be older than a change made here)
    return d;
  }, e => { siteP = null; throw e; });
  return siteP;
}
function forgetSite(){ siteP = null; try { sessionStorage.removeItem(SITE_KEY); } catch {} }
/* A daily time limit for the one person who asked for it (api/_usage.js). Everyone else gets usage: null and nothing runs. */
function watchTime(){
  if (PREVIEW || !myEmail()) return;
  siteCfg().then(d => {
    if (!d || !d.usage) return;
    const tick = () => {
      if (document.visibilityState !== 'visible') return;
      api('/api/leaderboard', { method:'POST', body:{ action:'usage' } }).then(u => { if (u && u.locked) timeUp(u); }).catch(() => {});
    };
    tick(); setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
  }).catch(() => {});
}
function timeUp(u){
  if (document.getElementById('timeup')) return;
  const el = document.createElement('div'); el.id = 'timeup';
  el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;' +
    'background:var(--bg,#111);color:var(--text,#fff);font:400 1.125rem/1.5 var(--font-ui,system-ui)';
  el.innerHTML = '<div><div style="font-size:1.75rem;font-weight:700;margin-bottom:6px">That’s your ' + u.minutes + ' minutes for today.</div><div style="opacity:.7">See you tomorrow.</div></div>';
  document.body.appendChild(el);
  document.documentElement.style.overflow = 'hidden';
  addEventListener('keydown', e => { e.stopImmediatePropagation(); e.preventDefault(); }, true);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchTime, { once:true }); else setTimeout(watchTime, 0);
/* Who you are, as far as the pages need to know at once (the owner, 25 November 2026): your year and whether you're staff,
   from the settings above, kept on this device (msc.who, for whoever is signed in) so pages can decide before anything
   loads. Years 7 to 9 don't see the arcade or multiplayer games (html[data-young], games.js); staff don't see the forum
   (html[data-staff]; the server keeps it from them too) and get a note about the site once (staffNote). */
const WHO_KEY = 'msc.who';
function who(){
  try { const w = JSON.parse(localStorage.getItem(WHO_KEY) || 'null'), me = String(myEmail() || '').toLowerCase();
        return w && me && w.email === me ? w : null; } catch { return null; }
}
const youngYear = y => Number(y) >= 7 && Number(y) <= 9;
function markWho(w){
  const r = document.documentElement;
  if (w && youngYear(w.year)) r.setAttribute('data-young', ''); else r.removeAttribute('data-young');
  if (w && w.staff) r.setAttribute('data-staff', ''); else r.removeAttribute('data-staff');
  /* the game pages of their own (Mahjong club, Hong Kong Mahjong, TAS runs) aren't for Years 7 to 9 */
  if (w && youngYear(w.year) && /\/(mahjong|hkmahjong|tas)(\.html)?$/i.test(location.pathname)) location.replace('games.html');
}
function keepWho(email, d){
  if (!email || !d || !('staff' in d)) return;
  const w = { email, year: d.year || null, staff: !!d.staff };
  try { localStorage.setItem(WHO_KEY, JSON.stringify(w)); } catch {}
  markWho(w);
  staffNote(w);
}
/* (marked at once from this device's copy: just after myEmail, below) */
/* staff, once (remembered in their settings): what the site is, and why some things are hidden */
function staffNote(w){
  if (!w || !w.staff || PREVIEW || get('tt.staffnote', false) || document.querySelector('.mscnote')) return;
  setTimeout(() => {
    if (get('tt.staffnote', false) || document.querySelector('.mscnote')) return;
    const n = document.createElement('div');
    n.className = 'mscnote staffnote'; n.setAttribute('role', 'alertdialog'); n.setAttribute('aria-labelledby', 'staffnoteh');
    n.innerHTML = '<p class="mscnoteh" id="staffnoteh">A note for staff</p>' +
      '<div class="mscnoteb"><p>This site is educational first and foremost, and it isn’t meant to be anything more.</p>' +
      '<p><b>Privacy.</b> Everyone’s data is kept private, and students can only see their own information or what’s public. The student forum isn’t shown to staff, for the students’ privacy.</p>' +
      '<p><b>Games.</b> Years 7 to 9 only see the timetable games. The arcade and multiplayer games are hidden for them.</p></div>' +
      '<button type="button" class="btn primary">Got it</button>';
    document.body.appendChild(n);
    const b = n.querySelector('button');
    b.onclick = () => { n.remove(); set('tt.staffnote', true); };
    try { b.focus({ preventScroll:true }); } catch {}
  }, 1500);
}

/* students who've been through the timetable's first-run tour (tour.js: its last step is 'home', and Skip counts) and are known
   not to share, on Home, until it's closed or they do: a request to share your timetable, as a small note in the corner (the
   owner, 14 December 2026; it was Home's greeting for an evening, which was too much). Closing it is remembered with the
   account (tt.sharenote). It waits for the tour, an open box or another note, and never takes the keyboard. */
if (PG === 'home' && !PREVIEW) (function shareNote(){
  const done = () => !hasCreds() || schoolSigned() || get('tt.sharenote', false) || get('msc.sharing', null) !== false || !get('tt.compass', '') || !(window.Tour && window.Tour.seen('home'));
  let tries = 0;
  const show = () => {
    const w = who(); if (done() || (w && w.staff)) return;
    if (!w || document.querySelector('.mscnote,.tourveil,dialog[open]')){ if (++tries < 60) setTimeout(show, 2000); return; }
    const n = document.createElement('div');
    n.className = 'mscnote sharenote'; n.setAttribute('role', 'status'); n.setAttribute('aria-labelledby', 'sharenoteh');
    n.innerHTML = '<p class="mscnoteh" id="sharenoteh">A message from MSC Unofficial</p>' +
      '<div class="mscnoteb"><p>Please share your timetable, if you\u2019re happy to. Once you do, you can see the timetables of everyone else who shares theirs.</p>' +
      '<p class="mscnotea">To turn it on, go to Settings \u2192 Share with others. You can turn it off again there.</p></div>' +
      '<div class="mscnotef"><button type="button" class="btn primary">Open Settings</button><button type="button" class="btn">Dismiss</button></div>';
    document.body.appendChild(n); solidBg(n);
    const [go, no] = n.querySelectorAll('button'), close = () => { n.remove(); set('tt.sharenote', true); };
    no.onclick = close; go.onclick = () => { close(); if (window.openSettings) window.openSettings(); else location.href = './'; };
  };
  setTimeout(show, 4000);
})();

/* ═══ What uses other people's timetables is for people who share their own (the owner, 14 December 2026): the timetable
   search, class lists, Free periods and the timetable games. Trying one says so, and offers to share there and then. The server
   holds the same rule (api/_shared.js, api/daily.js); this is so nobody meets an error. Signed out, each page asks you to
   sign in as before; staff have nothing to share and aren't asked; not known yet counts as open, and the server answers. */
const SHARE_GAMES = ['dailyguess', 'whose', 'quartets', 'fours', 'guesswho', 'classroom', 'chain', 'oddone'];
const shareLocked = () => { if (PREVIEW || !hasCreds() || schoolSigned() || get('msc.sharing', null) !== false) return false; const w = who(); return !(w && w.staff); };
let shareHow = {};                             // the timetable page's own ways of sharing and linking (index.html), as with its Settings
function shareBox(el, then, no){               // the message and its buttons, in a page or in the box below
  const link = get('tt.compass', '');
  el.classList.add('sharelock');
  el.innerHTML = '<h2 id="sharelockh">Share your timetable first</h2>' +
    '<p>To access other people’s shared timetables, you have to share yours first.' + (link ? '' : ' That needs your Compass calendar, which you haven’t linked yet.') + '</p>' +
    '<p class="sharelocks">Only students who share theirs can open yours: your classes, rooms and teachers for the fortnight. Your year’s daily games can use it too. You can stop in Settings at any time, and your shared copy is deleted.</p>' +
    '<p class="sharelocke" role="alert" hidden></p>' +
    '<div class="mscnotef"><button type="button" class="btn primary">' + (link ? 'Share mine' : 'Link Compass') + '</button>' + (no ? '<button type="button" class="btn">Not now</button>' : '') + '</div>';
  const [go, not] = el.querySelectorAll('button'), er = el.querySelector('.sharelocke');
  if (not) not.onclick = no;
  go.onclick = async () => {
    if (!link){ if (no) no(); if (shareHow.link) shareHow.link(); else location.href = './?share'; return; }
    go.disabled = true; go.textContent = 'Sharing…'; er.hidden = true;
    let bad = ''; try { bad = await (shareHow.share || accountWays.share)(true); } catch (e){ bad = e.message; }
    if (!bad){ if (no) no(); if (then) then(); return; }
    go.disabled = false; go.textContent = 'Share mine'; er.textContent = bad; er.hidden = false;
  };
}
function shareAsk(then){
  if (document.querySelector('dialog.sharelock')) return;
  const d = document.createElement('dialog'); d.setAttribute('aria-labelledby', 'sharelockh');
  shareBox(d, then, () => d.close());
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  document.body.appendChild(d); d.showModal(); solidBg(d);
}
/* a link to one of them, on any page: answered where it was pressed. (A new tab is left alone: the page says it there.) */
addEventListener('click', e => {
  const a = !e.defaultPrevented && !e.button && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.target.closest && e.target.closest('a[href]');
  if (!a || !shareLocked()) return;
  let u; try { u = new URL(a.href); } catch { return; }
  if (u.origin !== location.origin || /^\/beta\//.test(u.pathname)) return;
  const at = u.pathname.replace(/^.*\//, '').replace(/\.html$/, ''), user = u.searchParams.get('user');
  if (!(at === 'free' || (at === 'games' && SHARE_GAMES.includes(u.searchParams.get('play'))) ||
        ((at === '' || at === 'index') && user && user.toLowerCase() !== String((get('tt.creds', null) || {}).email || '').toLowerCase().split('@')[0]))) return;
  e.preventDefault(); e.stopImmediatePropagation();
  shareAsk(() => { location.href = a.href; });
}, true);

/* A list or menu floating over the page (suggestions, pickers): when the theme's panel colour is see-through (the glass
   and translucent themes), it gets a solid backing of that same colour laid over white (light text: near-black), so
   whatever is behind never shows through its text. Opaque themes are left exactly as they are. (The owner, 26 November 2026.) */
function solidBg(el){
  try {
    el.style.backgroundColor = '';
    const cs = getComputedStyle(el);
    const parse = s => { const n = (String(s).match(/-?[\d.]+/g) || []).map(Number), f = /^color\(/.test(s) ? 255 : 1;
      return [n[0] * f, n[1] * f, n[2] * f, n.length > 3 ? n[3] : 1]; };
    const [r, g, b, a] = parse(cs.backgroundColor);
    if (!(a < 0.94)) return;
    const t = parse(cs.color), lightText = (0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2]) / 255 > 0.5;
    const base = lightText ? [22, 22, 26] : [252, 252, 253], mix = (c, i) => Math.round((c || 0) * a + base[i] * (1 - a));
    el.style.backgroundColor = 'rgb(' + mix(r, 0) + ',' + mix(g, 1) + ',' + mix(b, 2) + ')';
  } catch (e) {}
}

/* the loading indicator (styles in theme.css): what's loading, then "still
   loading" after 6 s and a plain note after 20 s. sm: a compact one. */
const escHtml = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
function loader(text, late, opts){
  opts = opts || {};
  return '<span class="ld' + (opts.sm ? ' sm' : '') + '" role="status" aria-live="polite"><span class="ldspin" aria-hidden="true"></span><span>' +
    '<span class="ldt">' + escHtml(text || 'Loading…') + '</span>' +
    (opts.sm ? '' : '<span class="ldlate">' + escHtml(late || 'Still loading…') + '</span>' +
      '<span class="ldslow"><b>This is taking much longer than usual.</b> The school’s system may be slow right now. Wait a little, or reload the page.</span>') +
    '</span></span>';
}
const myEmail = () => {
  const c = get('tt.creds', null);
  return get('tt.email', (c && c.email) || '');
};
/* The school's own system is back (15 December 2026): signing in is the school username and password again, kept on this device
   only and sent with each request, never stored by the site (index.html, api/timetable.js). The sign-in the email code earned
   (12 to 15 December) isn't a password: it's taken off once, so the page asks for the real one. Who you are stays, and so does
   everything else. */
{ const c = get('tt.creds', null);
  try {
    if (!localStorage.getItem('msc.schoolback')){
      localStorage.setItem('msc.schoolback', '1');
      if (c && /^msc1\./.test(String(c.password || ''))) localStorage.setItem('tt.creds', JSON.stringify({ email:c.email, password:'' }));
    }
  } catch {} }
markWho(who());          // Years 7 to 9 and staff, from this device's copy, before anything else loads (see who())

/* ── settings sync (Phase 1) ───────────────────────────────────────────
   Mirror the tt.* bag to /api/prefs, keyed by school login, so settings
   follow the user rather than the device. localStorage stays the offline
   cache; the server copy wins on load. Never synced: the password, the
   device-local timetable cache, the raw-string notes, and the local sync
   bookkeeping key. */
const SYNC_SKIP = new Set(['tt.creds', 'tt.compass', 'tt.cache', 'tt.notes', 'tt.syncedat']);

function hasCreds(){
  const c = get('tt.creds', null);
  return !!(c && c.email && c.password);
}
/* signed in with the school's own password (not the emailed-code sign-in of 12 to 15 December): everything is open, and there's nothing to share */
function schoolSigned(){
  const c = get('tt.creds', null);
  return !!(c && c.email && c.password && !/^msc1\./.test(String(c.password)));
}
function apiUrl(path){
  const u = new URL(path, location.href);
  return u.origin === location.origin ? u.pathname + u.search : u.toString();
}
function collectPrefs(){
  const blob = {};
  for (let i = 0; i < localStorage.length; i++){
    const k = localStorage.key(i);
    if (k && k.startsWith('tt.') && !SYNC_SKIP.has(k)) blob[k] = get(k);
  }
  return blob;
}

let pushTimer = null;
function scheduleSync(){
  if (!hasCreds() || PREVIEW) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => { pushTimer = null; flushPush(); }, 900);
}
async function flushPush(keepalive){
  if (!hasCreds()) return;
  try {
    const res = await fetch(apiUrl('/api/prefs'), {
      method: 'PUT', keepalive: !!keepalive,
      headers: Object.assign({ 'Content-Type': 'application/json' }, apiHeaders()),
      body: JSON.stringify(collectPrefs())
    });
    if (res.ok){
      const out = await res.json().catch(() => null);
      if (out && out.updated_at) set('tt.syncedat', out.updated_at);  // in SYNC_SKIP → no echo
    }
  } catch {}
}
/* Public: schedule a debounced push. Pages that write tt.* through their own
   set() (index.html) call this so their changes sync too. */
const syncPush = scheduleSync;

async function syncPull(force){
  if (!hasCreds() || PREVIEW) return;
  /* once every 5 minutes in a tab, not on every page (the owner, 28 November 2026: Vercel's CPU allowance was nearly used up,
     and this was a call per page per person). A change made here is still sent at once (scheduleSync); signing in forces a
     pull (index.html). Another device's change shows within 5 minutes, or in a new tab. */
  try {
    const k = 'tt.pullat', last = +(sessionStorage.getItem(k) || 0);
    if (!force && Date.now() - last < 5 * 60e3) return;
    sessionStorage.setItem(k, String(Date.now()));
  } catch {}
  let payload = null;
  try {
    const res = await fetch(apiUrl('/api/prefs'), { headers: apiHeaders(), cache: 'no-store' });
    if (!res.ok) return;
    payload = await res.json();
  } catch { return; }

  const data = payload && payload.data;
  if (!data || typeof data !== 'object') return;

  const stamp = payload.updated_at || null;
  if (stamp === get('tt.syncedat', null)) return;   // already in sync

  /* A new stamp doesn't mean anything changed. Most often it is this device's
     own last push: a change made just before leaving a page is sent as the page
     goes (pagehide), and that page never reads the answer, so the stamp it
     would have kept is lost. So compare the values themselves (in a form that
     ignores key order: jsonb doesn't keep it), and skip any key this page has
     already written (ours is newer). This used to reload regardless, and a
     reloading page writes keys of its own, so quick clicking between pages
     could reload one several times over. */
  const changed = [];
  /* what you've seen only ever grows: the later day of the two for each thing, so another device's older copy can't bring a
     NEW tag back. If that leaves the server behind, it's told. */
  const mine = get('tt.news_seen', {}) || {}, theirs = data['tt.news_seen'];
  if (theirs && typeof theirs === 'object' && !Array.isArray(theirs)){
    const both = Object.assign({}, theirs);
    for (const k in mine) if (!(both[k] >= mine[k])) both[k] = mine[k];
    if (canon(both) !== canon(theirs)) scheduleSync();
    data['tt.news_seen'] = both; touched.delete('tt.news_seen');
  }
  if (typeof data['tt.news_read'] === 'string' && data['tt.news_read'] < (get('tt.news_read', '') || '')) delete data['tt.news_read'];
  for (const k in data){
    if (!k.startsWith('tt.') || SYNC_SKIP.has(k) || touched.has(k)) continue;
    if (canon(get(k, null)) !== canon(data[k])) changed.push(k);
  }
  if (!changed.length){ set('tt.syncedat', stamp); return; }

  pulling = true;
  try { changed.forEach(k => { try { localStorage.setItem(k, JSON.stringify(data[k])); } catch {} }); }
  finally { pulling = false; }
  set('tt.syncedat', stamp);
  apply();

  /* Something really did change on another device. The page captured its
     state from localStorage before this pull resolved (grid DOM, view mode,
     colours), so it reloads once to pick the new values up: never twice for
     the same stamp in a tab. */
  try {
    if (sessionStorage.getItem('tt.pullreload') === String(stamp)) return;
    sessionStorage.setItem('tt.pullreload', String(stamp));
  } catch {}
  try { location.reload(); } catch {}
}
/* a value in one fixed form: object keys sorted, so two copies compare equal whatever order their keys came in */
function canon(v){
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  return JSON.stringify(v === undefined ? null : v);
}

/* flush a pending change when leaving the page */
addEventListener('pagehide', () => {
  if (!pushTimer) return;
  clearTimeout(pushTimer); pushTimer = null;
  flushPush(true);
});

/* ── What's new ──────────────────────────────────────────────────────
   One list for the "What's new" sheet (Home's footer) and the NEW tags.
   Newest first. key: the thing a NEW tag sits on ('game:<id>'), cleared when
   you open it; no key, no tag (just the list). A tag also stops after
   NEWS_DAYS. What you've seen is kept with your account (tt. keys sync).
   tag: what the tag says, 'New' unless given (e.g. 'Updated' for a change to
   something people already know).
   To announce something: add a line at the top. */
const NEWS = [
  { id:'themes7', date:'2026-12-13', title:'New themes', by:'mr burns',
    text:'A new set of themes have been added across multiple genres: Cyberpunk, Vectorheart, Acid Graphix and Windows XP. The old Cyberpunk theme has been renamed to Techwear.' },
  { id:'compass', date:'2026-12-12', title:'Compass migration', by:'pugmeowla & mr burns',
    text:'Migrated the website to use compass. Most of the site unaffected, but some features involving sharing of timetables have been modified for the new restrictions.' },
  { id:'surreal', date:'2026-11-29', title:'Surrealism', by:'mr burns',
    text:'A new  theme has been added with seven surreal animated backgrounds cropped from real images. Synthwave is also downscaled slightly for crispier edges and cleaner antialiasing.' },
  { id: 'mahjong', date:'2026-11-27', title:'Mahjong overhaul', by:'pugmeowla',
    text:'Full Mahjong overhaul inspired by Lets Mahjong'},
  { id:'multiplayer', date:'2026-11-26', title:'Multiplayer overhaul', by:'mr burns & pugmeowla',
    text:'Multiplayer games now support direct peer to peer connection on the same WiFi network, with a Sydney based fallback. This means that multiplayer games should be up to 100 times faster than previously.' },
  { id:'anticheat', date:'2026-11-25', title:'Anti-cheat update', by:'ryanfish',
    text:'Snake, 2048 and Tetris scores now get checked before they go on the leaderboard. Bots can race on the new TAS boards instead.' },
  { id:'themes6', date:'2026-11-22', title:'Vaporwave splits into Synthwave', by:'mr burns',
    text:'Vaporwave has been separated into a new Synthwave theme. Both have been deslopified with real 3D models and lighting.' },
  { id:'themes5', date:'2026-11-21', title:'Theme finder and more new themes', by:'mr burns',
    text:'Themes have been moved to a new theme finder page. 10 unqiue new themes have been added including DORFic, Frutiger Eco, Deconstructivism, Coquette, Bauhaus and De Stijl. The Cities Collection includes Sydney, Tokyo, Hong Kong and Chongqing, with more coming soon.' },
  { id:'reactavg', date:'2026-11-21', key:'game:react', tag:'Updated', title:'Reaction time rebalance', href:'games.html?play=react', by:'mr burns',
    text:'Your time is now the average of three tries in a row, so consistency is rewarded. The leaderboard has been wiped.' },
  { id:'reactfast', date:'2026-11-20', title:'Reaction time patch', href:'games.html?play=react', by:'mr burns',
    text:'The 60ms reaction time lower limit has been removed.' },
  { id:'yearboards', date:'2026-11-20', title:'Cohort leaderboards', by:'mr burns',
    text:'Leaderboards are separated into cohorts, and can be accessed with the drop down.' },
  { id:'whose', date:'2026-11-20', key:'game:whose', title:'Whose Timetable?', href:'games.html?play=whose', by:'mr burns',
    text:'A new daily game: reveal a random classmate’s timetable period by period to guess who it is. Quartets has also become Triplets with a palettable 3x3 grid.' },
  { id:'study', date:'2026-11-19', title:'Study tracker', by:'mr burns',
    text:'On the revision page, you can now add timed tasks for each subject. Set a goal, and you will be reminded when the time is up.' },
  { id:'themes4', date:'2026-11-19', title:'Frutiger Aero', by:'mr burns',
    text:'Frutiger Aero yams 12 o’clock... now available through the settings page. Dark mode hides another new theme. (:' },
  { id:'ghostlobbies', date:'2026-11-18', title:'No more ghost lobbies', by:'pugmeowla',
    text:'Public lobbies now close once everyone has left, even if someone’s device went to sleep or lost its connection. Empty lobbies drop off the list within a couple of minutes.' },
  { id:'themes3', date:'2026-11-17', title:'Gen X Soft Club', by:'mr burns',
    text:'Gen X Soft Club theme now available on the settings page for a moody 2000s aesthetic.' },
  { id:'themes2', date:'2026-11-14', title:'Themes overhaul', by:'mr burns',
    text:'Nine themes have been rebuilt from the ground up, each with its own layout, transitions and backgrounds. ' +
         'Disable animations through the settings menu. New themes include: Skeuomorphism, Y2K Futurism, Vaporwave, Editorial, Art Deco and Maximalism. ' +
         'Sci-fi is now Cyberpunk and Brutal is Neo Brutalism. Old themes are available in the settings page. Custom themes can now be shared as a code.' },
  { id:'favicons', date:'2026-11-12', title:'Dynamic favicons', by:'pugmeowla & mr burns',
    text:'Website favicon now dynamically update to match your selected theme.' },
  { id:'reactfix', date:'2026-11-12', title:'Reaction leaderboard fixed', by:'mr burns',
    text:'Reaction times under 80 ms were culled from the leaderboard to fix a bug.', href:'games.html?play=react' },
  { id:'qtdiff', date:'2026-11-12', key:'game:quartets', title:'How hard was today?', by:'mr burns',
    text:'Quartets results now show roughly how hard the day was for your year, group by group.', href:'games.html?play=quartets' },
  { id:'quartets', date:'2026-11-10', key:'game:quartets', title:'Quartets', by:'mr burns',
    text:'A new daily puzzle: sort 16 people from your year into four groups of four.', href:'games.html?play=quartets' },
  { id:'multiplayer', date:'2026-11-10', title:'Multiplayer Tetris and Snake', by:'mr burns',
    text:'Play Tetris or Snake online with friends.', href:'games.html?play=tetris' },
  { id:'poll', date:'2026-11-09', title:'Weekly polls', by:'mr burns & pugmeowla',
    text:'Vote anonymously in a weekly poll. Every Friday, the winners are announced.', href:'home.html' },
  { id:'dgarchive', date:'2026-11-09', key:'game:dailyguess', title:'Daily Guess Who archive', by:'mr burns',
    text:'Play previous games through the archive and see how your year went.', href:'games.html?play=dailyguess' }
];
/* NEW tags that have no What's-new entry (the owner writes those): key and the day it came. Newest first. */
/* The four themes of 13 December 2026 are here twice: that day's entry is for whoever comes back that evening, the next
   day's for whoever had already been that day before they were out (a tag only shows for what came after your last visit). */
const TAGS = [
  ...['grunge', 'vector', 'acid', 'xp'].flatMap(id => [{ key:'theme:' + id, date:'2026-12-14' }, { key:'theme:' + id, date:'2026-12-13' }]),
  { key:'game:fours', date:'2026-11-25' },            // Quartets again
  { key:'game:jimall', date:'2026-11-24' }            // Button Pushers
];
const NEWS_DAYS = 21;
const ymd = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const recent = n => Date.now() - Date.parse(n.date + 'T00:00:00') < NEWS_DAYS * 864e5;
/* Who sees NEW tags (the owner, 24 November 2026): only for things that came since your last visit before today, so
   someone here for the first time sees none; and none at all when there are more than TAG_MAX of them (after a long
   time away a page of tags says nothing). A tag goes once you open the thing. msc.lastvisit / msc.prevvisit are days,
   kept on this device only (a synced key would cost a server call each day for everyone). Someone who used the site
   before these keys existed counts from 2026-11-23, so what came since still shows for them. */
const TAG_MAX = 4;
const visitBase = (() => {
  const LV = 'msc.lastvisit', PV = 'msc.prevvisit', rd = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  const today = ymd(), last = rd(LV);
  if (last === today) return rd(PV) || today;
  let prev = last;
  if (!prev){
    const before = ['tt.creds', 'tt.news_read', 'tt.news_seen', 'tt.syncedat'].some(k => { try { return localStorage.getItem(k) != null; } catch { return false; } });
    prev = before ? '2026-11-23' : today;
  }
  try { localStorage.setItem(PV, prev); localStorage.setItem(LV, today); } catch {}
  return prev;
})();
/* every NEW tag that could show now: [{ key, date, tag }], or none when there are too many */
function liveTags(){
  const today = ymd();                                // (and not before its day: one dated ahead waits for it)
  const all = NEWS.filter(n => n.key).concat(TAGS).filter(n => recent(n) && n.date > visitBase && n.date <= today);
  if (new Set(all.map(n => n.key)).size > TAG_MAX) return [];
  const seen = get('tt.news_seen', {}) || {};
  return all.filter(n => n.date > seenTo(seen, n.key));
}
/* how far you've seen a thing: up to the day it was last opened; for a theme, or the day you were last in the Theme finder */
const isTheme = k => /^theme:/.test(k);
const seenTo = (seen, key) => { const a = seen[key] || '', b = isTheme(key) ? seen.themes || '' : ''; return a > b ? a : b; };
/* seen now, up to its newest entry, whether or not that has shown yet: one dated a day ahead would otherwise turn up
   tomorrow on something already opened. Nothing is written (or sent) when there is no tag to come. */
function markSeen(name, has){
  const seen = get('tt.news_seen', {}) || {};
  const newest = NEWS.concat(TAGS).filter(n => n.key && has(n.key) && recent(n) && n.date > visitBase).reduce((d, n) => n.date > d ? n.date : d, '');
  if (!newest || newest <= seenTo(seen, name)) return;
  const today = ymd();
  set('tt.news_seen', Object.assign({}, seen, { [name]:newest > today ? newest : today }));
}
/* a NEW tag on this key? */
function newsActive(key){ return liveTags().some(n => n.key === key); }
/* the keys with a tag now (Home's Games tile) */
const tagKeys = () => [...new Set(liveTags().map(n => n.key))];
/* what that tag says: the newest unseen entry's tag, or 'New' */
function newsTag(key){
  const n = liveTags().find(n => n.key === key);
  return (n && n.tag) || 'New';
}
const newsSeen = key => markSeen(key, k => k === key);
/* New themes (the owner, 14 December 2026): all their tags go once you've been to the Theme finder, where they still show for
   that one visit (themes.html), and a theme's own goes as soon as it's opened there or switched on from anywhere. */
const themesNew = () => liveTags().some(n => isTheme(n.key));
const themesSeen = () => markSeen('themes', isTheme);
if (!PREVIEW){
  const worn = () => newsSeen('theme:' + readState().skin);
  worn(); addEventListener('tt:skin', worn);
}
/* the sheet: anything recent you haven't seen there yet */
const newsUnread = () => { const r = get('tt.news_read', '') || ''; return NEWS.filter(n => recent(n) && n.date > r); };
function newsRead(){ if (NEWS.length && newsUnread().length) set('tt.news_read', NEWS.reduce((d, n) => n.date > d ? n.date : d, '')); }      // (the latest date, wherever it is in the list)

window.TT = { LS, get, set, SKINS, skinName, SKIN_IDS, QUICK_SKINS, ASSET_V, PG, nav, fxOn, warmSkins, fxButtons, lookRow, accountBox, lookRows, fxRows, origBox, skinFold, skinPicker, schoolBreak, iconChoice, themeCode, parseThemeCode, useThemeCode, codeBox, iconButtons,
              NEWS, newsActive, newsTag, newsSeen, themesNew, themesSeen, tagKeys, newsUnread, newsRead, preview: !!PREVIEW, SHOWCASE, setMod, isMod: isModHere,
              CUSTOM_FONTS, CUSTOM_DEFAULTS, inkFor, readState, apply,
              apiGet, api, siteCfg, forgetSite, who, shareLocked, schoolSigned, shareAsk, shareBox, shareGames: SHARE_GAMES, shareWays: w => { shareHow = w; }, solidBg, surScene, surShift, SU_SCENES, edinburgh, loader, myEmail, EMAIL_DOMAIN, syncPull, syncPush, layout,
              /* has a school login saved on this device. Note this is not the
                 same as myEmail(), which is whose timetable you are looking at
                 and can be set without ever signing in. */
              signedIn: hasCreds };

/* returning users: pull the server copy on load */
if (hasCreds()) syncPull();

/* ── offline ───────────────────────────────────────────────────────────────
   Register the service worker so the site opens without a network. Pages are
   network-first inside it, so this can never serve a stale build; /sw-off
   removes it again if it ever needs undoing. Registration is deliberately
   quiet: a browser that refuses it just carries on online-only. */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))){
  addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
})();

/* ── a Back button at the start of the header, only where Home isn't enough:
   the games and revision pages, while a game or subject is open (games.js shows
   and hides it). It goes back if you came from another page of this site,
   otherwise to Home; a page can handle it first (window.TTBack returning true). */
/* Studio: Home is the timetable with the site's pages under it, so the Home
   buttons and the "MSC Unofficial" links go there instead of home.html */
const studioHome = () => ['studio','apple'].includes(document.documentElement.getAttribute('data-skin'));
function homeLinks(){
  try {
    document.querySelectorAll('a.btn.icon[href="home.html"], a.sitename[href="home.html"], a[data-home]').forEach(a => {
      if (!a.dataset.home) a.dataset.home = a.getAttribute('href');
      a.setAttribute('href', studioHome() && document.documentElement.getAttribute('data-pg') !== 'timetable' ? './' : a.dataset.home);
    });
  } catch {}
}
/* …and Home itself isn't a page in Studio: home.html goes to the timetable,
   on load or the moment Studio is picked there, except home.html?show=forum
   or ?show=poll (the timetable's Forum and Poll tiles) and a moderator's poll
   preview (?pollpreview=) */
function studioAway(){
  const root = document.documentElement, show = new URLSearchParams(location.search).get('show');
  /* the Forum and Poll tiles open Home showing only that (studio.css hides the rest) */
  root.toggleAttribute('data-show', false);
  if (!studioHome() || root.getAttribute('data-pg') !== 'home') return;
  if (show === 'forum' || show === 'poll'){ root.setAttribute('data-show', show);
    /* its Timetable button is the way home here: say so, with the house */
    const homeBtn = () => { const b = document.getElementById('ttbtn'); if (!b) return;
      b.title = 'Home'; b.setAttribute('aria-label', 'Home'); if (window.Icon && Icon.svg) b.innerHTML = Icon.svg('house'); };
    if (document.readyState === 'complete') homeBtn(); else addEventListener('load', homeBtn, { once:true });
    return; }
  if (!/[?&]pollpreview=/.test(location.search)) location.replace('./' + location.hash);
}
studioAway();
/* Studio on a computer: the pages under the timetable's menu fill exactly one window and
   don't scroll (long lists scroll inside their own panel). html.stfit turns the layouts on
   (skins/studio.css). Accessibility → Zoom scales <body> and browsers disagree on whether
   a set height is zoomed too, so set it, measure, and correct once. Games and Mahjong fit
   themselves (games.js, mahjong.js). */
const FIT_PAGES = ['calendar', 'free', 'resources', 'finder'];      /* revision fits itself in games.js, like games */
function studioFit(){
  try {
    const root = document.documentElement, w = document.querySelector('.wrap'); if (!w) return;
    const pg = root.getAttribute('data-pg');
    if (pg === 'games' || pg === 'revision' || pg === 'mahjong' || pg === 'timetable') return;
    const on = studioHome() && innerWidth > 860 && (FIT_PAGES.includes(pg) || (pg === 'home' && root.hasAttribute('data-show')));
    root.classList.toggle('stfit', on);
    if (!on){ w.style.height = ''; return; }
    w.style.height = innerHeight + 'px';
    const h = w.getBoundingClientRect().height;
    if (h && Math.abs(h - innerHeight) > .5) w.style.height = (innerHeight * innerHeight / h) + 'px';
  } catch {}
}
/* Apple theme: every page sits in a Mac window with a sidebar (skins/apple.css).
   The sidebar lists the site's pages (the current one selected), Settings at
   the foot, and on the timetable Now and Next above the list (index.html fills
   #apnow). Phones don't get it: they keep each page's own header. */
const APNAV = [
  ['timetable', './', 'Timetable', '#ff3b30', '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>'],
  ['calendar', 'calendar.html', 'Calendar', '#af52de', '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8 14h2M12 14h2M16 14h0M8 17h2"/>'],
  ['free', 'free.html', 'Free periods', '#30c05a', '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2A5 5 0 0 1 21 19"/>'],
  ['finder', 'finder.html', 'Networking', '#00a38b', '<circle cx="12" cy="5" r="2.2"/><circle cx="5" cy="18" r="2.2"/><circle cx="19" cy="18" r="2.2"/><path d="M11 7 6 16M13 7l5 9M7.2 18h9.6"/>'],
  ['revision', 'revision.html', 'Revision', '#ff9f0a', '<path d="M4 20l4-1L19 8l-3-3L5 16z"/><path d="M14 7l3 3"/>'],
  ['resources', 'resources.html', 'Resources', '#0a84ff', '<path d="M5 5a2 2 0 0 1 2-2h11v15H7a2 2 0 0 0-2 2z"/><path d="M5 20a2 2 0 0 0 2 1h11v-3"/>'],
  ['games', 'games.html', 'Games', '#ff375f', '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3M15 12h.01M17.5 13.5h.01"/>'],
  ['themes', 'themes.html', 'Theme finder', '#af52de', '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.7 1.6-1.6 0-.5-.2-.9-.5-1.2-.3-.4-.5-.8-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4.1-4-7.4-9-7.4Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>'],
  ['forum', 'home.html?show=forum', 'Forum', '#30b0c7', '<path d="M4 5h16v11H9l-5 4z"/>'],
  ['poll', 'home.html?show=poll', 'Poll', '#ffcc00', '<path d="M5 20V10M12 20V4M19 20v-7"/>'],
  ['mahjong', 'mahjong.html', 'Mahjong club', '#e0303a', '<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="9" r="2"/><path d="M9 15h6"/>']
];
function appleShell(){
  try {
    const root = document.documentElement, on = root.getAttribute('data-skin') === 'apple';
    let side = document.getElementById('apside');
    root.classList.toggle('apshell', on);
    if (!on){ if (side) side.remove(); return; }
    if (!document.body) return;
    const pg = root.getAttribute('data-pg'), here = pg === 'home' ? (root.getAttribute('data-show') || '') : pg;
    if (!side){
      side = document.createElement('aside');
      side.id = 'apside'; side.setAttribute('aria-label', 'Pages');
      side.innerHTML = '<div class="apbrand">MSC Unofficial</div>' + (pg === 'timetable' ? '<section id="apnow" aria-label="Now and next"></section>' : '') +
        '<nav class="aplist">' + APNAV.map(([id, href, name, c, ic]) =>
          '<a href="' + href + '" data-p="' + id + '" style="--c:' + c + '"><span class="apic"><svg viewBox="0 0 24 24" aria-hidden="true">' + ic + '</svg></span>' + name + '</a>').join('') + '</nav>' +
        '<button type="button" class="apset"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>Settings</button>';
      side.querySelector('.apset').onclick = () => {
        const b = document.getElementById('settings') || document.querySelector('[aria-label="Settings"]:not(.apset)');
        if (b) b.click();
      };
      document.body.prepend(side);
    }
    side.querySelectorAll('.aplist a').forEach(a => { const cur = a.dataset.p === here; a.classList.toggle('on', cur); if (cur) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  } catch {}
}
/* The "site is down" screen (HANDOFF 8.249). To take it away: OUTAGE = false, and a new version stamp.
   Once a visit (per tab), over whichever page is opened first; a button goes through to the site, since saved timetables
   still work. Not over the sign-in link from an email. */
(() => {
const OUTAGE = false;
const signingIn = /[?&]signin\b/.test(location.search);          // (read now: the timetable page tidies it out of the address)
function outageScreen(){
  let seen = false; try { seen = !!sessionStorage.getItem('msc.outage'); } catch {}
  if (!OUTAGE || seen || document.getElementById('mscDown') || signingIn) return;
  const c = TT.get('tt.cache', null), saved = !!(c && c.payload && (c.payload.timetable || []).length && (c.email || '') === (TT.get('tt.email', '') || '')), d = document.createElement('dialog');
  d.id = 'mscDown'; d.setAttribute('aria-labelledby', 'mscDownT');
  d.innerHTML = '<style>html:has(#mscDown[open]){overflow:hidden}' +
    '#mscDown{position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:24px;box-sizing:border-box;border:0;border-radius:0;box-shadow:none;transform:none;animation:none;overflow:auto;background:var(--bg);color:var(--text);font-family:var(--font-ui)}' +
    '#mscDown[open]{display:flex}#mscDown::backdrop{background:var(--bg)}#mscDown>div{margin:auto;width:100%;max-width:560px}' +
    '#mscDown h1{margin:0 0 18px;font:var(--display-w,700) clamp(2rem,6vw,3rem)/1.12 var(--font-display);letter-spacing:var(--display-ls);text-transform:var(--display-tt);color:var(--text)}' +
    '#mscDown p{margin:0 0 14px;font-size:1.0625rem;line-height:1.6;color:var(--text)}#mscDown nav{display:flex;flex-wrap:wrap;gap:10px;margin-top:26px}' +
    '#mscDown button{font:600 1rem/1.2 var(--font-ui);padding:13px 20px;border-radius:min(var(--radius),14px);border:1px solid var(--line);background:transparent;color:var(--text);cursor:pointer}' +
    '#mscDown button.go{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}#mscDown button:focus-visible{outline:3px solid var(--accent);outline-offset:3px}</style>' +
    '<div><h1 id="mscDownT">MSC Unofficial is down.</h1>' +
    '<p>The school has switched from their old API to Compass, so the entire backend needs to be rewritten. In the meantime, the cached timetables are still available but many features will be broken.</p>' +
    '<p>Expect the website to return by Tuesday latest.</p>' +
    '<nav>' + (saved ? '<button type="button" class="go" data-tt>See my timetable</button>' : '') + '<button type="button"' + (saved ? '' : ' class="go"') + ' data-on>Continue to the site</button></nav></div>';
  d.addEventListener('close', () => { try { sessionStorage.setItem('msc.outage', '1'); } catch {} d.remove(); });
  d.querySelector('[data-on]').onclick = () => d.close();
  const tt = d.querySelector('[data-tt]');
  if (tt) tt.onclick = () => { try { sessionStorage.setItem('msc.outage', '1'); } catch {} if (/\/(index\.html)?$/.test(location.pathname)) d.close(); else location.href = './'; };
  document.body.appendChild(d); d.showModal();
}
/* as soon as there's a page to cover, so it doesn't flash first */
(function early(){ if (document.body) outageScreen(); else if (OUTAGE) setTimeout(early, 15); })();
})();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', appleShell); else appleShell();
addEventListener('tt:look', appleShell);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', studioFit); else studioFit();
addEventListener('resize', studioFit);
addEventListener('load', studioFit);
addEventListener('tt:look', studioFit);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', homeLinks); else homeLinks();
addEventListener('tt:look', () => { studioAway(); homeLinks(); });
(function(){
  function addBack(){
    const crumbs = document.querySelector('.pagehead .crumbs');
    const page = document.body && document.body.dataset.page;
    if (!crumbs || document.getElementById('hdrback') || (page !== 'games' && page !== 'revision')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn icon'; b.id = 'hdrback'; b.title = 'Back'; b.setAttribute('aria-label', 'Back');
    b.innerHTML = window.Icon ? Icon.svg('arrow-left') : '&#8592;';
    b.onclick = () => {
      if (typeof window.TTBack === 'function' && window.TTBack()) return;
      let fromHere = false;
      try { fromHere = !!document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1; } catch {}
      if (fromHere) history.back(); else location.href = studioHome() ? './' : 'home.html';
    };
    b.hidden = !(window.TTBackOn && window.TTBackOn());
    crumbs.insertBefore(b, crumbs.firstChild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addBack); else addBack();
})();

/* ══════════════════════════════════════════════════════════════════
   LIMINAL: the building (skins/liminal.css has the look of the rest).

   Home's pages are doors, at the ends of the corridors off one small room.
   The building goes on a long way past them, for no reason, and there are
   things in it to find. All of it, and the light in it, come from
   tools/liminal/world.py; this draws it (WebGL 2, no library) and lets you
   walk round it.

     Click the floor    walk there
     Click a door       walk to it, open it, go in: it is that page's own link
     Click a thing      go over and see what it says
     Hold and drag      to look: left, right, up, down
     Arrow keys, WASD   while the cursor is over it, or once you've clicked on it: A and D step sideways, Q and E
                        (or left and right) turn, Shift runs, H goes back to the
                        first room, Enter opens the nearest door
     On a phone         tap, drag, or use the stick in the corner

   THINGS TO FIND (don't read this if you'd rather look): one stretch of
   wallpaper is upside down, and isn't there. The mannequins only move when
   you can't see them. There is somebody at the far end of the street until
   you get close. The light switch works, and F is a torch. The water coolers
   change how tall you are. A computer will choose a page for you. The tape,
   and the camera, turn on the found footage look. Don't press the button.
   Every house on the street opens: one has a city in it, and one has the same
   living room nine times. The stairs go up to a hatch; over it is a door with a
   keypad, and its four numbers (different for everybody) are on scraps of paper
   in the motel yard, the last living room, the city and the mahjong room.
   Type "noclip" while you're walking. Ten circles are lying about, one of
   each; with all ten, the building stops holding things down.

   SETTINGS, under Animation, while this theme is on (fxRows in theme.js):
   Found footage (tt.footage), the picture as a 1990s camcorder saw it, and
   Buzzing lights (tt.hum), the sound of them.

   The same nine links stay underneath as a list, for going straight there and
   for anyone not using a mouse. With reduced motion, Animation off, or no
   WebGL 2 there is no walking: a photograph of the empty room is there instead,
   over the same nine links (skins/liminal.css).

   Look away (another tab) and one thing in the building has changed; on the
   other pages you are in a different room. All that is kept, on this device,
   is which circles you have (li.circles), the four numbers and whether you have
   found them and used them (li.code, li.notes, li.open)
   and those two settings.
   ══════════════════════════════════════════════════════════════════ */
(() => {
"use strict";
const root = document.documentElement, ROOMS = ['hall', 'arcade', 'pool', 'mall'];
const HERE = new URL('../images/liminal/', (document.currentScript && document.currentScript.src) || location.href).href;
const calm = () => root.dataset.motion === 'reduced' || root.dataset.fx === 'off' || matchMedia('(prefers-reduced-motion:reduce)').matches;
const now = () => { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; return [(d.getHours() % 12 + m / 60) * 30, m * 6]; };      /* where a clock's hands are */
const tiles = () => [...document.querySelectorAll('.qtiles .qtile')].slice(0, 9), pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = a => Math.atan2(Math.sin(a), Math.cos(a));
let on = false, walk = null, starting = 0, last = '';

const opt = k => { try { return /on/.test((window.TT && TT.get ? TT.get(k, '') : localStorage.getItem(k)) || ''); } catch { return false; } }, setOpt = (k, v) => { try { window.TT && TT.set ? TT.set(k, v ? 'on' : '') : localStorage.setItem(k, v ? 'on' : ''); } catch {} };
const WAY = { n:[0, -1], s:[0, 1], e:[1, 0], w:[-1, 0] };

const VS = `#version 300 es
in vec3 p; in vec2 u, l; uniform mat4 cam, at; out vec2 U, L; out float D; out vec3 V;
void main(){ V = vec3(0.); vec4 q = cam * at * vec4(p, 1.); U = u; L = l; D = q.w; gl_Position = q; }`;
const VK = `#version 300 es
in vec3 p; in vec2 u; in uvec3 k; uniform mat4 cam; uniform float loose, t; uniform vec2 odd; uniform int dark; out vec2 U, L; out float D; out vec3 V;
void main(){ vec3 a = p * 65.535 - vec3(0., 1., float(k.z >> 12u) * -64.); uint c = dark == 1 ? k.y : k.x; V = vec3(float(c >> 11), float((c >> 5) & 63u) * .5, float(c & 31u)) / 31.; V *= V; L = vec2(0.); U = u;
  float n = float(k.z & 4095u); if (n == odd.x) a.y = odd.y - a.y; a.y += loose * (.28 + .22 * sin(n * 2.4) + .07 * sin(t * .7 + n)); a.x += loose * .05 * sin(t * .5 + n * 1.7); vec4 q = cam * vec4(a, 1.); D = q.w; gl_Position = q; }`;
const FS = `#version 300 es
precision highp float; in vec2 U, L; in float D; in vec3 V; uniform sampler2D pic, light; uniform vec4 tint; uniform float baked, hum, torch; uniform vec2 res; out vec4 o;
void main(){ vec4 c = texture(pic, U); if (c.a < (baked > 1.5 ? .45 : .02)) discard; vec3 b = c.rgb * c.rgb, a, q = texture(light, L).rgb;
  if (baked > .5 && baked < 1.5){ vec2 e = 1.4 / vec2(textureSize(pic, 0)); float r = dot(c.rgb - texture(pic, U + vec2(e.x, e.y)).rgb, vec3(.33)); b *= clamp(1. + r * 3.2 * exp(-D * .32), .6, 1.5); }      /* the weave stands up a little */
  a = b * (baked > 1.5 ? V * tint.rgb * hum : baked > .5 ? q * q * tint.rgb * hum : tint.rgb * (L.x > 0. ? L.x : 1.)); if (baked > 1.5) c.a = 1.;
  vec2 m = (gl_FragCoord.xy / res - .5) * vec2(res.x / res.y, 1.); a += b * vec3(1., .96, .84) * torch * smoothstep(.46, .06, length(m)) * 1.5 / (1. + D * D * .06);
  a = mix(vec3(.085, .068, .022) * hum * tint.a, a, exp(-D * .021)); a *= 1.75; a = a * (1. + a * .12) / (1. + a * .72); o = vec4(sqrt(a), c.a); }`;
/* and then the picture: clean, or as an old camcorder had it (tape): soft, its colour smeared sideways, lines of it slipping, noise, scan lines, the date */
const VP = `#version 300 es
in vec2 p; out vec2 U; void main(){ U = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const FP = `#version 300 es
precision highp float; in vec2 U; uniform sampler2D pic, stamp; uniform vec2 px, res; uniform float t, white, tape; out vec4 o;
float n(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233)) + t) * 43758.5453); }
void main(){ vec2 c = U - .5, u = .5 + c * (1. - tape * .16 * dot(c, c)); const vec3 W = vec3(.299, .587, .114);
  if (tape > .5){ float l = floor(U.y * 240.), k = fract(U.y * .5 + t * .043), b = smoothstep(.965, .985, k) * smoothstep(1., .985, k); u.x += (n(vec2(l, 1.)) - .5) * .0016 + (n(vec2(l, 3.)) - .5) * .02 * b + smoothstep(.035, 0., U.y) * (.02 + .012 * n(vec2(l, 9.))); }
  vec3 a = texture(pic, u).rgb;
  if (tape > .5){ vec3 s = vec3(0.); for (int i = 0; i < 9; i++) s += texture(pic, u + vec2((float(i) - 6.) * 1.7 * px.x, px.y * .6)).rgb; s /= 9.; vec3 e = a - (texture(pic, u + vec2(px.x * 2., 0.)).rgb + texture(pic, u - vec2(px.x * 2., 0.)).rgb) * .5; float y = dot(a + e * .55, W); a = y * .94 + .035 + (s - dot(s, W)) * 1.02; a = mix(a, a * vec3(1.03, 1.01, .90), .8); }
  a += max(textureLod(pic, u, 4.).rgb - .72, 0.) * (.42 + tape * .3) + max(textureLod(pic, u, 6.).rgb - .66, 0.) * (.30 + tape * .3);
  float g = n(floor(gl_FragCoord.xy / mix(1., max(1., res.y / 480.), tape))) - .5, h = n(floor(gl_FragCoord.xy / vec2(max(1., res.y / 160.), max(1., res.y / 480.)))) - .5; a += g * mix(.022, .11, tape) + h * tape * .07 * (1.2 - dot(a, W));
  if (tape > .5){ a *= 1. - .10 * (.5 + .5 * cos(gl_FragCoord.y * 6.2831 * 240. / res.y)); vec2 q = (U - vec2(.045, .055)) * vec2(res.x / res.y, 1.) / vec2(.46, .115); if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.){ vec4 w = texture(stamp, vec2(q.x + (n(vec2(floor(U.y * 240.), 5.)) - .5) * .008, 1. - q.y)); a = mix(a, w.rgb, w.a * .9); } }
  a *= 1. - mix(.30, .74, tape) * pow(length(c * vec2(1., .92)), 3.) * 2.; o = vec4(mix(a, vec3(1., .99, .93), white), 1.); }`;

async function build(host){
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha:false, antialias:false, depth:false, powerPreference:'low-power' });
  if (!gl) return null;
  const began = root.dataset.mode === 'dark'; let night = began; const image = (n, x = '.webp') => new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = no; i.src = HERE + n + x; });
  const map = () => self.LIMINAL_MAP ? Promise.resolve(self.LIMINAL_MAP) : new Promise((yes, no) => { const s = document.createElement('script'); s.src = new URL('../../skins/liminal-map.js', HERE).href; s.onload = () => yes(self.LIMINAL_MAP); s.onerror = no; document.head.append(s); });
  const WALLS = ['paper', 'wet', 'dirty', 'scratched', 'tile', 'carpet', 'ceiling', 'road', 'torn', 'floral', 'boards'], KIT = ['own', 'vol2', 'office', 'mix'];
  const [M, light, set, walls, kit] = await Promise.all([map(), image(night ? 'light-night' : 'light-day'), image('mj'), Promise.all(WALLS.map(n => image('w-' + n))), Promise.all(KIT.map(n => image('kit-' + n)))]);
  try { await document.fonts.load('30px "Averia Sans Libre"'); } catch {}
  const links = tiles(), C = M.cell, H = 2.6, T = {}, bytes = (s, K) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return new K(a.buffer); };
  const kind = (x, z) => (M.map[Math.floor(z / C)] || '')[Math.floor(x / C)] || '#', high = (x, z) => M.high[kind(x, z)] || 0;

  /* ── drawing ── */
  const program = (v, f) => {
    const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]){ const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    ['p', 'u', 'l', 'k'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    return new Proxy({ p }, { get:(o, k) => k === 'p' ? p : k in o ? o[k] : (o[k] = gl.getUniformLocation(p, k)) });
  };
  const P = program(VS, FS), K = program(VK, FS), Q = program(VP, FP), ani = gl.getExtension('EXT_texture_filter_anisotropic');
  const texture = (src, tile, old) => {
    const t = old || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    const w = tile ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (ani && tile) gl.texParameterf(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t;
  };
  const sheet = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  const flat = (r, g, b) => texture(sheet(2, 2, x => { x.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')'; x.fillRect(0, 0, 2, 2); }));
  WALLS.forEach((n, i) => { T['w-' + n] = texture(walls[i], n !== 'torn'); }); const sheets = kit.map(k => texture(k));
  Object.assign(T, { trim:flat(196, 178, 118), white:flat(222, 212, 176), one:flat(255, 255, 255), dead:flat(120, 116, 92), ivory:flat(240, 231, 203), green:flat(52, 112, 64), brass:flat(196, 156, 84), dark:flat(34, 32, 28) });
  const lamp = texture(light); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const mesh = list => {                              /* [corners, pattern, light] by four */
    const v = [], x = []; list.forEach(([p, u, l], n) => { for (let i = 0; i < 4; i++) v.push(...p[i], ...u[i], ...(l ? l[i] : [0, 0])); x.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3); });
    const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(x), gl.STATIC_DRAW);
    [[0, 3, 0], [1, 2, 12], [2, 2, 20]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o); }); return { a, n:x.length };
  };
  const heap = g => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, bytes(g.corners, Uint16Array), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bytes(g.faces, Uint32Array), gl.STATIC_DRAW);
    [0, 1, 3].forEach(i => gl.enableVertexAttribArray(i)); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 16, 0); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 16, 6); gl.vertexAttribIPointer(3, 3, gl.UNSIGNED_SHORT, 16, 10); gl.bindVertexArray(null); return { a, parts:g.parts }; };
  const goods = heap(M), FAR = 63; let past = null, fetching = null;      /* FAR: anything further down the plan than this is only reached through a door, and its things come in a file of their own */
  const far = () => fetching = fetching || (self.LIMINAL_FAR ? Promise.resolve() : new Promise((yes, no) => { const s = document.createElement('script'); s.src = new URL('../../skins/liminal-far.js', HERE).href; s.onload = yes; s.onerror = no; document.head.append(s); })).then(() => { if (!dead) past = heap(self.LIMINAL_FAR); }).catch(() => { fetching = null; });
  const body = { a:gl.createVertexArray(), n:0 }; { const w = bytes(M.body, Float32Array), N = new Map(), key = i => w[i].toFixed(3) + ',' + w[i + 1].toFixed(3) + ',' + w[i + 2].toFixed(3), v = new Float32Array(w.length / 5 * 7); body.n = w.length / 5;
    for (let i = 0; i < w.length; i += 15){ const a = [0, 1, 2].map(k => w[i + 5 + k] - w[i + k]), b = [0, 1, 2].map(k => w[i + 10 + k] - w[i + k]), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; for (const j of [0, 5, 10]){ const m = N.get(key(i + j)) || [0, 0, 0]; n.forEach((q, k) => { m[k] += q; }); N.set(key(i + j), m); } }
    for (let i = 0; i < body.n; i++){ const n = N.get(key(i * 5)), l = Math.hypot(...n) || 1; for (let k = 0; k < 5; k++) v[i * 7 + k] = w[i * 5 + k]; v[i * 7 + 5] = clamp(.46 + .62 * n[1] / l + .22 * Math.abs(n[0] / l), .2, 1.2); } gl.bindVertexArray(body.a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); [0, 1, 2].forEach(i => gl.enableVertexAttribArray(i)); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 28, 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 28, 20); }
  const by = {}; M.quads.forEach(([m, p, u, l]) => (by[m] = by[m] || []).push([p, u, l]));
  const shell = Object.entries(by).map(([m, q]) => ({ m:T['w-' + m] || T[m], g:mesh(q) }));
  const UV = [[0, 1], [1, 1], [1, 0], [0, 0]], card = mesh([[[[-.5, 0, 0], [.5, 0, 0], [.5, 1, 0], [-.5, 1, 0]], UV]]), leaf = mesh([[[[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], UV]]), floor = mesh([[[[-.5, 0, .5], [.5, 0, .5], [.5, 0, -.5], [-.5, 0, -.5]], UV]]);
  const full = gl.createVertexArray(); gl.bindVertexArray(full); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  /* how much light there is at a place, for anything that isn't part of the building */
  const PPM = M.ppm, read = im => sheet(im.width, im.height, x => x.drawImage(im, 0, 0)).getContext('2d').getImageData(0, 0, im.width, im.height).data; let seen = read(light);
  const glow = (x, z) => { const s = [0, 0, 0]; for (const o of [0, 1024]){ const i = (Math.round(z * PPM) * light.width + Math.round(x * PPM) + o) * 4; for (let k = 0; k < 3; k++) s[k] += (seen[i + k] / 255) ** 2; } return s.map(v => v * (night ? 1 : .85) + (night ? .014 : .06)); };

  /* ── the doors, their names, the signs ── */
  const FONT = '"Averia Sans Libre",sans-serif', name = i => (links[i] && links[i].querySelector('.tname').textContent.trim()) || '';
  /* Every page's name was lettered by somebody else, for some other building: its board, its ink, its typeface, how big, how far
     apart, and what's wrong with it (a letter from another set, one that has dropped, one put up the wrong way round) */
  const LETTERS = [
    { f:'overpass',        bg:'#27477a', ink:'#f3f1e4', px:92, gap:1,   odd:{ 6:{ dy:7, r:.05 } } },
    { f:'old-standard-tt', bg:'#a9c2bd', ink:'#23303f', px:98, gap:5,  odd:{ 0:{ k:1.16 }, 5:{ gap:13 } } },
    { f:'cooper-hewitt',   bg:'#1f6a49', ink:'#e6f1d8', px:88, gap:3,   odd:{ 2:{ r:Math.PI, dy:-1 }, 5:{ k:.86 }, 9:{ dim:.45 } } },
    { f:'courier-prime',   bg:'#74472b', ink:'#f0dfb4', px:94, gap:-2,  odd:{ 1:{ dy:-5 }, 3:{ dy:5 }, 6:{ dy:-3 }, 8:{ dy:6 } } },
    { f:'patrick-hand',    bg:'#33423a', ink:'#e9e9d9', px:112, gap:2,  odd:{ 4:{ r:Math.PI, dy:-3 } }, lean:-.022 },
    { f:'saira-condensed', bg:'#c98d1f', ink:'#2b1c0c', px:110, gap:10, odd:{ 4:{ f:'bowlby-one', k:.66 } } },
    { f:'bowlby-one',      bg:'#56406f', ink:'#efc552', px:80, gap:3,   odd:{ 1:{ k:.86 }, 3:{ k:1.12 }, 4:{ dy:-6, r:-.08 } } },
    { f:'limelight',       bg:'#d3a09a', ink:'#4c1626', px:90, gap:2,   odd:{ 6:{ f:'overpass' }, 9:{ dy:6, r:.07 } } },
    { f:'chonburi',        bg:'#962a1f', ink:'#efd08a', px:78, gap:3,   odd:{ 3:{ flip:true }, 8:{ dy:-5 } } }];
  await Promise.all([...new Set(LETTERS.map(l => l.f))].map(async f => { try { document.fonts.add(await new FontFace('Sign ' + f, 'url(' + new URL('../../skins/fonts/sign-' + f + '.woff2', HERE).href + ')').load()); } catch {} }));
  const HI = 160, board = (page, arrow = '', says = name(page)) => {
    const L = LETTERS[page % LETTERS.length], text = [...says], face = o => Math.round(L.px * (o.k || 1)) + 'px "Sign ' + (o.f || L.f) + '",' + FONT, m = document.createElement('canvas').getContext('2d'), E = 40, A = arrow ? 84 : 0; let w = E;
    if (arrow === '←') w += A; const set = text.map((ch, i) => { const o = L.odd[i] || {}; m.font = face(o); const q = { ch, o, w:m.measureText(ch).width, x:w }; w += q.w + L.gap + (o.gap || 0); return q; }); w = Math.ceil(w - L.gap + (arrow === '←' ? 0 : A) + E);
    let seed = page * 97 + 13; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    return sheet(w, HI, c => {
      c.fillStyle = '#efeadb'; c.fillRect(0, 0, w, HI); c.fillStyle = L.bg; c.fillRect(10, 10, w - 20, HI - 20);
      c.save(); c.beginPath(); c.rect(10, 10, w - 20, HI - 20); c.clip(); for (let i = 0; i < 5; i++){ const x = rnd() * w, y = rnd() * HI, R = 90 + rnd() * 160, g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, i % 2 ? 'rgba(255,240,190,.13)' : 'rgba(30,18,0,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, HI); } c.restore();
      c.textAlign = 'center'; c.textBaseline = 'alphabetic'; m.font = face({}); const cap = m.measureText('H').actualBoundingBoxAscent, mid = m.measureText('x').actualBoundingBoxAscent / 2, low = HI / 2 + cap / 2 - (/[gpqy]/.test(says) ? 5 : 0); c.fillStyle = c.strokeStyle = L.ink; if (L.lean){ c.translate(w / 2, HI / 2); c.rotate(L.lean); c.translate(-w / 2, -HI / 2); }
      for (const { ch, o, w:cw, x } of set){ const up = o.r > 3 ? mid : 0; c.save(); c.globalAlpha = o.dim || 1; c.font = face(o); c.translate(x + cw / 2, low + (o.dy || 0) - up); if (o.r) c.rotate(o.r); if (o.flip) c.scale(-1, 1); c.fillText(ch, 0, up); c.restore(); }
      if (arrow){ c.save(); c.translate(arrow === '←' ? E + 26 : w - E - 26, HI / 2); c.rotate({ '←':Math.PI, '→':0, '↑':-Math.PI / 2 }[arrow]); c.lineWidth = 11; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(-28, 0); c.lineTo(22, 0); c.moveTo(4, -21); c.lineTo(25, 0); c.lineTo(4, 21); c.stroke(); c.restore(); }
    }); };
  const wood = col => texture(sheet(512, 512, (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++){ x.fillStyle = 'rgba(' + (Math.random() < .5 ? '96,74,26,' : '255,246,206,') + Math.random() * .05 + ')'; x.fillRect(Math.random() * w, Math.random() * h - 60, 1 + Math.random(), 40 + Math.random() * 160); } }), 1);
  const paint = wood('#cfc298'), PAINT = { red:wood('#8a3123'), steel:wood('#9aa09c'), plain:paint };
  const glass = texture(sheet(256, 128, (x, w, h) => { x.fillStyle = '#efefef'; x.fillRect(0, 0, w, h); for (const y of [38, 90]){ const g = x.createLinearGradient(0, y - 26, 0, y + 26); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, y - 26, w, 52); } x.fillStyle = 'rgba(120,112,80,.16)'; for (let i = 0; i < w; i += 4) x.fillRect(i, 0, 1, h); for (let i = 0; i < h; i += 4) x.fillRect(0, i, w, 1); }));
  const lit4 = v => [[v, 0], [v, 0], [v, 0], [v, 0]], UW = q => q.map(p => [p[0] + p[2] * .3, 1 - p[1]]), cube = mesh([[[[-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5]], 1], [[[.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, -.5], [.5, 1, -.5]], .7], [[[-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, .5], [-.5, 1, -.5]], .78], [[[.5, 0, .5], [.5, 0, -.5], [.5, 1, -.5], [.5, 1, .5]], .84], [[[-.5, 1, .5], [.5, 1, .5], [.5, 1, -.5], [-.5, 1, -.5]], 1.15], [[[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5]], .5]].map(([p, v]) => [p, UV, lit4(v)]));
  const ball = (() => { const f = []; for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++){ const at = (a, b) => { const t = a / 10 * 6.2832, q = b / 6 * 3.1416; return [Math.sin(q) * Math.cos(t), Math.cos(q), Math.sin(q) * Math.sin(t)]; }, p = [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)]; f.push([p, UV, p.map(n => [.42 + .75 * Math.max(0, n[1] * .75 + n[2] * .5) ** 1.5, 0])]); } return mesh(f); })();
  function panels(w, h){                              /* four sunk panels, each with a raised middle; its edges catch the light from above */
    const f = [], T0 = .042, q = (p, v) => f.push([p, UW(p), lit4(v)]), r = (x0, y0, x1, y1, z, v) => q([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], v);
    const slope = (x0, y0, x1, y1, z0, e, z1) => { q([[x0, y0, z0], [x1, y0, z0], [x1 - e, y0 + e, z1], [x0 + e, y0 + e, z1]], z1 < z0 ? 1.18 : .70); q([[x0 + e, y1 - e, z1], [x1 - e, y1 - e, z1], [x1, y1, z0], [x0, y1, z0]], z1 < z0 ? .62 : 1.16); q([[x0, y0, z0], [x0 + e, y0 + e, z1], [x0 + e, y1 - e, z1], [x0, y1, z0]], z1 < z0 ? .80 : .92); q([[x1 - e, y0 + e, z1], [x1, y0, z0], [x1, y1, z0], [x1 - e, y1 - e, z1]], z1 < z0 ? .94 : .84); };
    const X = [0, .13 * w, .455 * w, .545 * w, .87 * w, w], Y = [0, .11 * h, .46 * h, .54 * h, .93 * h, h], e = Math.min(.018, w * .02);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++){ const [a, b, c, d] = [X[i], Y[j], X[i + 1], Y[j + 1]]; if (i % 2 && j % 2){ slope(a, b, c, d, T0, e, T0 - .014); const g = e * 2.2; r(a + e, b + e, c - e, d - e, T0 - .014, .88); slope(a + g, b + g, c - g, d - g, T0 - .0135, e * 1.6, T0 - .004); r(a + g + e * 1.6, b + g + e * 1.6, c - g - e * 1.6, d - g - e * 1.6, T0 - .004, 1); } else r(a, b, c, d, T0, 1); }
    q([[0, 0, 0], [0, 0, T0], [0, h, T0], [0, h, 0]], .7); q([[w, 0, T0], [w, 0, 0], [w, h, 0], [w, h, T0]], .8); q([[0, h, T0], [w, h, T0], [w, h, 0], [0, h, 0]], 1.1); q([[w, 0, 0], [0, 0, 0], [0, h, 0], [w, h, 0]], .7); return mesh(f);
  }
  const doors = M.doors.filter(d => links[d.page]).map(d => {
    const n = WAY[d.face], r = [-n[1], n[0]], c = [(d.x + .5 + n[0] * .5) * C, (d.y + .5 + n[1] * .5) * C], t = board(d.page), th = [.235, .25, .22, .235, .25, .235, .22, .245, .23][d.page % 9], o = { ...d, n, r, c, yaw:Math.atan2(-n[0], -n[1]), open:0, tag:texture(t), th, tw:th * t.width / t.height, link:links[d.page], leaf:panels(d.w, d.h), lit:glow(c[0] - n[0] * .5, c[1] - n[1] * .5) };
    o.ty = d.up + d.h + .34 < H - .04 ? d.up + d.h + .11 : 1.62; o.stand = [c[0] - n[0] * 1.25, c[1] - n[1] * 1.25]; return o;
  });
  const leaves = {}, gates = M.gates.filter(g => WAY[g[2]]).map(([x, z, f, w, h, tx, tz, ty, says, key, col, up, lean]) => { const n = WAY[f], k = w + 'x' + h; return { gate:true, n, r:[-n[1], n[0]], c:[x, z], w, h, up, lean, yaw:Math.atan2(-n[0], -n[1]), open:0, to:[tx, tz, ty * Math.PI / 180], says, key, paint:PAINT[col], leaf:leaves[k] = leaves[k] || panels(w, h), lit:glow(x - n[0] * .7, z - n[1] * .7), stand:[x - n[0] * 1.02, z - n[1] * 1.02] }; });
  const climbs = M.gates.filter(g => !WAY[g[2]]).map(g => ({ key:g[9], x:g[0], z:g[1], to:[g[5], g[6], g[7] * Math.PI / 180] }));
  const signs = M.signs.map(([x, z, f, ids, lean]) => {
    const each = ids.map((p, i) => p === null ? null : board(p, '←↑→'[i])).filter(Boolean), n = WAY[f], t = sheet(each.reduce((a, q) => a + q.width, 0), HI, c => { let x = 0; for (const q of each){ c.drawImage(q, x, 0); x += q.width; } });
    return { x, z, yaw:Math.atan2(n[0], n[1]), t:texture(t), w:Math.min(1.94, .25 * t.width / t.height), h:Math.min(.25, 1.94 * t.height / t.width), lean };
  });
  const rear = (t => ({ t:texture(t), k:t.width / t.height }))(board(0, '↑', 'First room'));
  const boards = M.boards.map(([say, x, y, z, yaw, w, h]) => ({ x, y, z, yaw:yaw * Math.PI / 180, w, h, t:texture(sheet(768, 496, (c, W, H) => { c.fillStyle = '#263a6b'; c.textBaseline = 'middle'; const n = say.length, k = n > 5 ? 50 : 62; c.font = '400 ' + k + 'px ' + FONT; say.forEach((q, i) => { c.save(); c.translate(38 + (i * 7) % 11, (i + .75) * H / (n + .5)); c.rotate(-.012 + (i * 5 % 4) * .006); c.fillText(q, 0, 0); c.restore(); }); })) }));
  const things = M.things.map(([p, x, z, w, a, b]) => ({ x, z, w, a, b, door:doors.find(d => d.page === p) }));
  const ring = texture(sheet(128, 128, x => { x.lineWidth = 7; x.strokeStyle = 'rgba(255,250,220,.95)'; x.beginPath(); x.arc(64, 64, 52, 0, 7); x.stroke(); x.fillStyle = 'rgba(255,250,220,.18)'; x.fill(); })), shade = texture(sheet(128, 128, x => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,.72)'); g.addColorStop(.6, 'rgba(0,0,0,.32)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
  const face = document.createElement('canvas'), fx = face.getContext('2d'); face.width = face.height = 512; T.clock = gl.createTexture(); let minute = -1;
  function clock(){                                   /* numbered the wrong way round, and going the wrong way round, so it is right */
    const [h, m] = now(), k = Math.floor(m); if (k === minute) return; minute = k; fx.clearRect(0, 0, 512, 512); fx.fillStyle = '#efece0'; fx.beginPath(); fx.arc(256, 256, 254, 0, 7); fx.fill(); const g = fx.createRadialGradient(256, 256, 170, 256, 256, 256); g.addColorStop(0, 'rgba(90,70,20,0)'); g.addColorStop(1, 'rgba(90,70,20,.28)'); fx.fillStyle = g; fx.fill(); fx.fillStyle = fx.strokeStyle = '#1d1a18'; fx.textAlign = 'center'; fx.textBaseline = 'middle'; fx.font = '56px Arial,"Liberation Sans",sans-serif';
    for (let i = 1; i <= 12; i++){ const a = -i * Math.PI / 6; fx.fillText(i, 256 + Math.sin(a) * 186, 260 - Math.cos(a) * 186); } for (let i = 0; i < 60; i++){ const a = i * Math.PI / 30, r = i % 5 ? 236 : 226; fx.lineWidth = i % 5 ? 2 : 5; fx.beginPath(); fx.moveTo(256 + Math.sin(a) * r, 256 - Math.cos(a) * r); fx.lineTo(256 + Math.sin(a) * 246, 256 - Math.cos(a) * 246); fx.stroke(); }
    for (const [a, len, w] of [[h, 118, 13], [m, 176, 9]]){ fx.save(); fx.translate(256, 256); fx.rotate(-a * Math.PI / 180); fx.shadowColor = 'rgba(40,28,0,.5)'; fx.shadowBlur = 7; fx.shadowOffsetY = 5; fx.lineWidth = w; fx.beginPath(); fx.moveTo(0, 34); fx.lineTo(0, -len); fx.stroke(); fx.restore(); }
    fx.fillStyle = '#8d2a1c'; fx.beginPath(); fx.arc(256, 256, 10, 0, 7); fx.fill(); texture(face, 0, T.clock);
  }
  const card2 = document.createElement('canvas'), sx = card2.getContext('2d'); card2.width = 512; card2.height = 128; const stamp = gl.createTexture(); let stamped = '';
  function date(){ const d = new Date(), h = d.getHours(), a = (h < 12 ? 'AM ' : 'PM ') + String(h % 12 || 12).padStart(2, ' ') + ':' + String(d.getMinutes()).padStart(2, '0'), b = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[d.getMonth()] + '. ' + d.getDate() + ' 1996'; if (stamped === a + b) return; stamped = a + b; sx.clearRect(0, 0, 512, 128); sx.font = 'bold 50px "Courier New",monospace'; sx.textBaseline = 'top'; for (const [o, c] of [[3, 'rgba(0,0,0,.65)'], [0, '#f4f4ec']]){ sx.fillStyle = c; sx.fillText(a, 8 + o, 6 + o); sx.fillText(b, 8 + o, 66 + o); } texture(card2, 0, stamp); }

  /* ── where you are ── */
  const me = { x:31.05, z:32.2, yaw:0, pitch:-.04, bob:0, y:0, v:0, s:0, turn:0, pace:0, veer:0, free:false, path:null, goal:null, look:null }, stick = { x:0, y:0 }, keys = new Set(), at = { lx:0, ly:0, in:false, x:0, y:0, nx:0, ny:0, down:null, drag:false, touch:false }, view = { w:1, h:1, f:1 };
  let low = 1.52, stature = 1.52, torch = 0, ghost = false, tape = opt('tt.footage') ? 1 : 0, odd = -1, oddH = 2.6;
  const block = M.solids.map(s => s.slice()), G = .4, GW = Math.ceil(M.map[0].length * C / G), GH = Math.ceil(M.map.length * C / G);
  const wallAt = (x, z) => kind(x, z) === '#';
  const clear = (x, z, r = .27) => ghost ? x > 1 && z > 1 && x < M.map[0].length * C - 1 && z < M.map.length * C - 1 && Math.abs(z - FAR) > 1 : !(wallAt(x - r, z - r) || wallAt(x + r, z - r) || wallAt(x - r, z + r) || wallAt(x + r, z + r)) && !block.some(b => x > b[0] - r * .8 && x < b[2] + r * .8 && z > b[1] - r * .8 && z < b[3] + r * .8);
  const grid = new Uint8Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) grid[j * GW + i] = clear((i + .5) * G, (j + .5) * G) ? 1 : 0;
  const see = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .12); for (let i = 1; i <= n; i++) if (!clear(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, .26)) return false; return true; };
  const closest = (x, z) => { const i = Math.floor(x / G), j = Math.floor(z / G); for (let r = 0; r < 6; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r && grid[(j + b) * GW + i + a]) return (j + b) * GW + i + a; return -1; };
  function route(to){ if (ghost) return [to];                                 /* square by square, then cutting the corners */
    const a = closest(me.x, me.z), b = closest(...to), from = new Int32Array(GW * GH).fill(-2), q = [a]; if (a < 0 || b < 0) return null; from[a] = -1;
    for (let h = 0; h < q.length && from[b] === -2; h++){ const c = q[h]; for (const d of [1, -1, GW, -GW]) if (grid[c + d] && from[c + d] === -2){ from[c + d] = c; q.push(c + d); } }
    if (from[b] === -2) return null; const p = [to]; for (let c = b; c !== a && c >= 0; c = from[c]) p.unshift([(c % GW + .5) * G, (Math.floor(c / GW) + .5) * G]);
    const out = []; let here = [me.x, me.z]; while (p.length){ let i = Math.min(p.length - 1, 60); while (i > 0 && !see(here, p[i])) i--; here = p[i]; out.push(here); p.splice(0, i + 1); } return out;
  }
  function go(to, door){ me.free = false; me.veer = 0; if (door && door.c && Math.hypot(door.c[0] - me.x, door.c[1] - me.z) < 1.9 && -Math.sin(me.yaw) * door.n[0] - Math.cos(me.yaw) * door.n[1] > .3){ me.path = me.goal = null; me.look = door; host.classList.add('li-moved'); return wake(); }      /* already at it */
    const p = route(to); if (!p) return; me.path = p; me.goal = door || null; me.look = null; host.classList.add('li-moved'); wake(); }

  /* ── what is under the cursor ── */
  function ray(px, py){
    const ty = Math.tan(view.f / 2), a = (px / view.w * 2 - 1) * ty * view.w / view.h, b = (1 - py / view.h * 2) * ty, cp = Math.cos(me.pitch), sp = Math.sin(me.pitch), cy = Math.cos(me.yaw), sy = Math.sin(me.yaw);
    const y = b * cp + sp, f = cp - b * sp, d = [a * cy - f * sy, y, -a * sy - f * cy], l = Math.hypot(...d); return d.map(v => v / l);
  }
  function under(px, py){
    const d = ray(px, py), e = eye(); let wall = 70, k0 = kind(me.x, me.z), thin = false; for (let t = .1; t < 70; t += .05){ const x = me.x + d[0] * t, z = me.z + d[2] * t, h = high(x, z), y = e + d[1] * t; if (!h || y > h || (kind(x, z) === 'X' && k0 !== 'X' && z < 42.1)){ wall = t; thin = h && y <= h; break; } if (y < -.05) break; }
    let hit = null, best = wall + .35;
    const test = (x, z, yaw, w, lo, hi, o) => { const n = [Math.sin(yaw), Math.cos(yaw)], q = d[0] * n[0] + d[2] * n[1]; if (Math.abs(q) < .02) return; const t = ((x - me.x) * n[0] + (z - me.z) * n[1]) / q; if (t < .2 || t > best) return; const hx = me.x + d[0] * t - x, hz = me.z + d[2] * t - z, s = hx * n[1] - hz * n[0], y = e + d[1] * t; if (Math.abs(s) <= w / 2 && y >= lo && y <= hi){ best = t; hit = o; } };
    doors.forEach(o => { test(o.c[0], o.c[1], o.yaw, o.w + .16, o.up, o.up + o.h + .08, o); test(o.c[0], o.c[1], o.yaw, o.tw, o.ty, o.ty + o.th, o); });
    gates.forEach(o => { if (here(o.c[1])) test(o.c[0], o.c[1], o.yaw, o.w + .12, o.up, o.up + o.h + .06, o); });
    things.forEach(t => { if (t.door) test(t.x, t.z, t.door.yaw, t.w, t.a, t.b, t.door); });
    let egg = null; if (!hit) for (const g of [...M.eggs.map(q => ({ x:q[0], y:q[1], z:q[2], r:q[3], q })), ...circles.filter(c => !c.got).map(c => ({ x:c.x, y:.16, z:c.z, r:.3, c })), ...scraps.map(n => ({ x:n.x, y:n.y + n.h / 2, z:n.z, r:Math.max(.16, n.w * .6), q:[0, 0, 0, 0, '', 'scrap'], scrap:n })), ...climbs.map(c => ({ x:c.x, y:c.key === 'up' ? 1.5 : .1, z:c.z, r:c.key === 'up' ? .95 : .55, q:[0, 0, 0, 0, '', c.key], climb:c })), ...people.map(q => ({ x:q.x, y:q.y + q.s, z:q.z, r:.45 * q.s, q:q.far ? null : q.s < 1 ? [0, 0, 0, 0, 'It waves. You think it waves.'] : [0, 0, 0, 0, 'It has no face. It is looking at you anyway.'] }))]){ const vx = g.x - me.x, vy = g.y - e, vz = g.z - me.z, t = vx * d[0] + vy * d[1] + vz * d[2]; if (t < .2 || t > Math.min(best, 11)) continue; if (Math.hypot(vx - d[0] * t, vy - d[1] * t, vz - d[2] * t) < g.r){ best = t; egg = g; } }
    if (hit) return { door:hit }; if (egg && (egg.q || egg.c)) return { egg };
    if (thin) return { spot:[29, 43.2], floor:false }; const f = d[1] < 0 ? -e / d[1] : 1e9, t = Math.min(f, wall - .4), x = me.x + d[0] * t, z = me.z + d[2] * t; if (t < .3) return {};
    return { spot:[x, z], floor:f < wall };
  }
  const near = ([x, z]) => { if (clear(x, z)) return [x, z]; for (let r = .1; r < 2.4; r += .1) for (let a = 0; a < 6.28; a += .4){ const p = [x + Math.cos(a) * r, z + Math.sin(a) * r]; if (clear(...p)) return p; } return null; };
  const eye = () => me.y + low + Math.sin(me.bob) * .022, side = z => z > FAR, here = z => side(z) === side(me.z);

  /* ── the others, the ten circles, and anything that has something to say ── */
  const CK = 'li.circles', had = (() => { try { return new Set(JSON.parse(localStorage.getItem(CK)) || []); } catch { return new Set(); } })();
  const circles = M.circles.map(([x, y, z], i) => ({ x, z, i, got:had.has(i) })), people = M.people.map(([x, z, yaw, s = 1, y = 0], i) => ({ x, z, s, y, yaw:yaw * Math.PI / 180, far:i === M.people.length - 1, lit:glow(x, z) })); let loose = had.size >= 10 ? 1 : 0, saying = 0;
  /* ── mahjong tiles: rounded, ivory in front and green behind, a face each from images/liminal/mj.webp (tools/liminal/tiles.py) ── */
  const faces = texture(set, 1), HALF = [.375, .5, .26], RIM = .07, SEAM = -.07;
  const stand = (x, y, z, yaw, h, pitch = 0, roll = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw), k = Math.cos(pitch), q = Math.sin(pitch), a = Math.cos(roll) * h, b = Math.sin(roll) * h, X = [c, 0, -s], U = [q * s, k, q * c]; return new Float32Array([...X.map((v, i) => v * a + U[i] * b), 0, ...U.map((v, i) => v * a - X[i] * b), 0, k * s * h, -q * h, k * c * h, 0, x, y, z, 1]); };
  const tile = (f, n, m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], bright = 1, out = []) => {          /* a box with its edges rounded off: every point on it is pushed out from a smaller box inside */
    const steps = (a, more) => { const r = [...Array(n + 1)].map((_, i) => RIM * Math.tan(Math.PI / 4 * i / n)), v = [...r.map(q => q - RIM + a), ...r.map(q => RIM - a - q)]; if (more) v.push(more); return v.sort((p, q) => p - q); };
    const S = [steps(HALF[0]), steps(HALF[1]), steps(HALF[2], SEAM)], cell = (i, u, v) => [(i % 8 + u) / 8, (Math.floor(i / 8) + v) / 6];
    for (let k = 0; k < 3; k++) for (const e of [1, -1]){ const a = (k + 1) % 3, b = (k + 2) % 3;
      for (let i = 0; i + 1 < S[a].length; i++) for (let j = 0; j + 1 < S[b].length; j++){
        const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], P = [], U = [], L = []; if (e < 0) q.reverse(); const side = a === 2 ? S[2][i] + S[2][i + 1] : b === 2 ? S[2][j] + S[2][j + 1] : 0, green = k === 2 ? e < 0 : side / 2 < SEAM;
        for (const [g, h] of q){ const p = []; p[k] = e * HALF[k]; p[a] = S[a][g]; p[b] = S[b][h]; const inner = p.map((v, t) => clamp(v, RIM - HALF[t], HALF[t] - RIM)), d = p.map((v, t) => v - inner[t]), l = Math.hypot(...d), N = d.map(v => v / l), o = inner.map((v, t) => v + N[t] * RIM); o[1] += .5;
          const w = m[1] * N[0] + m[5] * N[1] + m[9] * N[2], tall = Math.hypot(m[4], m[5], m[6]), up = w / tall, u = o[0] / .75 + .5, v = 1 - o[1];
          P.push([0, 1, 2].map(t => m[t] * o[0] + m[4 + t] * o[1] + m[8 + t] * o[2] + m[12 + t])); U.push(k === 2 && e > 0 ? cell(f, .012 + u * .976, .010 + v * .98) : cell(green ? 44 : 43, .25 + .5 * (k ? u : o[2] + .5), .2 + .6 * v));
          L.push([Math.min(1.22, .70 + .30 * Math.max(0, N[2]) + (up > 0 ? .30 : .22) * up + .34 * Math.max(0, N[1] * N[2])) * bright, 0]); }
        out.push([P, U, L]); } }
    return out; };
  const TEN = [...Array(10)].map((_, i) => mesh(tile(i, 2))), dealt = (() => {       /* everything on the table is one thing to draw */
    const rad = Math.PI / 180, q = [], all = M.tiles || [], sum = (t, o) => t[o] + t[o + 1] + t[o + 2], lit = [8, 11].map(o => [0, 1, 2].map(i => all.reduce((n, t) => n + t[o + i], 0) / (all.length || 1))), mid = sum(lit[0], 0) || 1;
    all.forEach(t => tile(t[0], t[5] > .2 ? 3 : 1, stand(t[1], t[2], t[3], t[4] * rad, t[5], t[6] * rad, t[7] * rad), sum(t, 8) / mid, q)); return q.length && { g:mesh(q), lit }; })();
  /* ── the four numbers: different on every device, each on a scrap of paper somewhere ── */
  const kept = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  let code = kept('li.code', ''), opened = !!kept('li.open', 0); if (!/^\d{4}$/.test(code)){ const d = [...'0123456789']; code = ''; for (let i = 0; i < 4; i++) code += d.splice(Math.floor(Math.random() * d.length), 1)[0]; keep('li.code', code); } const known = new Set(kept('li.notes', []));
  const scraps = M.notes.map(([a, x, y, z, yaw, , w]) => ({ a, x, y, z, yaw:yaw * Math.PI / 180, w, h:w * .7, t:texture(sheet(320, 224, (c, W, H) => { c.fillStyle = '#efe08e'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(150,110,20,.10)'; for (let i = 34; i < H; i += 30) c.fillRect(0, i, W, 2); c.fillStyle = '#25304f'; c.font = '700 128px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(W / 2, H / 2 + 8); c.rotate(-.05); c.fillText(a + ' = ' + code['ABCD'.indexOf(a)], 0, 0); })) }));
  const banner = texture(sheet(1024, 352, (c, W, H) => { c.fillStyle = '#f7f1dc'; c.fillRect(0, 0, W, H); c.strokeStyle = '#b3241c'; c.lineWidth = 12; c.strokeRect(16, 16, W - 32, H - 32); c.fillStyle = '#b3241c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 118px ' + FONT; c.fillText('Congrats,', W / 2, 122); c.fillStyle = '#23251f'; c.font = '700 104px ' + FONT; c.fillText('you have no life', W / 2, 246); })), HUES = [flat(196, 44, 36), flat(222, 176, 56), flat(44, 118, 82), flat(52, 92, 156)];
  const pad = document.createElement('div'); pad.className = 'li-pad'; pad.hidden = true; pad.setAttribute('role', 'dialog'); pad.setAttribute('aria-label', 'Keypad'); let dialled = '';
  pad.innerHTML = '<div class="li-dig">' + [...'ABCD'].map(a => '<span><b></b><i>' + a + '</i></span>').join('') + '</div><p role="status"></p><div class="li-keys">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 'Clear', 0, 'Close'].map(k => '<button type="button" data-k="' + k + '">' + k + '</button>').join('') + '</div>';
  const dial = k => {
    const [note] = pad.getElementsByTagName('p'); if (k === 'Close'){ pad.hidden = true; cv.focus({ preventScroll:true }); return; } if (k === 'Clear') dialled = ''; else if (dialled.length < 4) dialled += k;
    [...pad.querySelectorAll('b')].forEach((b, i) => { b.textContent = dialled[i] || ''; }); if (dialled.length < 4) return void (note.textContent = known.size ? 'You have seen ' + [...known].sort().join(', ').replace(/, (?=.$)/, ' and ') + '.' : 'You haven’t seen any of them yet.');
    if (dialled === code){ note.textContent = 'It opens.'; opened = true; keep('li.open', 1); setTimeout(() => { if (dead) return; pad.hidden = true; dialled = ''; cv.focus({ preventScroll:true }); const g = gates.find(g => g.key === 'lock'); go(g.stand, g); }, 700); }
    else { note.textContent = 'No. Not that.'; setTimeout(() => { if (dialled.length === 4 && dialled !== code) { dialled = ''; pad.querySelectorAll('b').forEach(b => { b.textContent = ''; }); } }, 900); }
  };
  pad.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) dial(b.dataset.k); }); pad.addEventListener('keydown', e => { if (/^\d$/.test(e.key)){ dial(e.key); e.preventDefault(); } else if (e.key === 'Escape') dial('Close'); else if (e.key === 'Backspace') dial('Clear'); });
  const keypad = () => { if (opened){ const g = gates.find(g => g.key === 'lock'); go(g.stand, g); return; } dialled = ''; pad.hidden = false; dial('Clear'); pad.querySelector('button').focus({ preventScroll:true }); };
  const words = document.createElement('p'); words.className = 'li-say'; words.setAttribute('role', 'status');
  const say = t => { words.textContent = t; clearTimeout(saying); saying = setTimeout(() => { words.textContent = rest(); }, 9000); }, rest = () => { const n = circles.filter(c => c.got).length; return n ? n + (n === 1 ? ' circle' : ' circles') + ' of ten' : ''; };
  words.textContent = rest();
  async function lights(off){                         /* somebody has found the switch */
    const im = await image(off ? 'light-night' : 'light-day'); if (dead) return; texture(im, 0, lamp); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); seen = read(im); night = off; torch = off ? 1 : 0; doors.forEach(d => { d.lit = glow(d.c[0] - d.n[0] * .5, d.c[1] - d.n[1] * .5); }); people.forEach(q => { q.lit = glow(q.x, q.z); }); wake();
  }
  function nearer(){ const a = people.filter(q => !q.far && q.s === 1 && here(q.z)); a.sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z)).slice(0, 3).forEach((q, i) => { for (let r = 1.7; r < 4; r += .3){ const t = me.yaw + 2.2 + i * .95, x = me.x - Math.sin(t) * r, z = me.z - Math.cos(t) * r; if (clear(x, z)){ q.x = x; q.z = z; q.lit = glow(x, z); break; } } }); }
  const move = ([x, z, yaw], says) => { white = fade = 1; Object.assign(me, { x, z, yaw, y:0, v:0, s:0, pitch:-.04, path:null, goal:null, look:null, auto:false }); low = Math.min(stature, (high(x, z) || 7) - .32); climbing = null; if (says) say(says); wake(); };
  let climbing = null;
  function secret(k, g){
    if (k === 'scrap'){ known.add(g.scrap.a); keep('li.notes', [...known]); const n = known.size; say(g.scrap.a + ' is ' + code['ABCD'.indexOf(g.scrap.a)] + '. ' + (n < 4 ? ['', 'It must open something.', 'Two of four.', 'Three of four.'][n] : 'That’s all four. Now, where was that keypad?')); }
    if (k === 'up'){ far(); climbing = { t:0, x:me.x, z:me.z, to:g.climb.to }; }
    if (k === 'down') move(g.climb.to);
    if (k === 'keypad') keypad();
    if (k === 'won') say('Congrats, you have no life.');
    if (k === 'home') move([31.05, 32.2, 0]);
    if (k === 'game'){ const go = links[8] && links[8].getAttribute('href'); if (go) setTimeout(() => { if (!entering && Math.hypot(me.x - g.x, me.z - g.z) < 3){ if (go === '#') links[8].click(); else location.href = new URL('hkmahjong.html', links[8].href).href; } }, 3200); }
    if (k === 'drink'){ const to = /cold/.test(g.q[4]) ? 2.35 : .40; stature = stature === to ? 1.52 : to; if (stature === 1.52) say('You are the right size again. Probably.'); }
    if (k === 'switch'){ lights(!night); say(night ? 'Click. They come back on, one after another.' : 'Click. You have a torch. (F turns it on and off.)'); }
    if (k === 'tape'){ tape = tape ? 0 : 1; setOpt('tt.footage', tape); say(tape ? g.q[4] + ' You are in it.' : 'The tape stops.'); }
    if (k === 'pick'){ const d = pick(doors); say('C:\\> ' + name(d.page).toUpperCase()); setTimeout(() => { if (entering || dead) return; white = fade = 1; Object.assign(me, { x:d.stand[0] - d.n[0] * .4, z:d.stand[1] - d.n[1] * .4, yaw:d.yaw + .2, path:null }); me.look = d; wake(); }, 1700); }
    if (k === 'button'){ const was = night; lights(true).then(() => { torch = 0; nearer(); setTimeout(() => { if (!dead) lights(was).then(() => say('Everyone has moved.')); }, 2600); }); }
  }
  function meet(g){                                   /* you've walked over to it */
    if (g.c){ if (g.c.got) return; g.c.got = true; had.add(g.c.i); try { localStorage.setItem(CK, JSON.stringify([...had])); } catch {} const n = had.size; say(n >= 10 ? 'Ten of circles. The building lets go of everything.' : ['', 'A circle. There are ten of these in a set that stops at nine.', 'Two circles.', 'Three.', 'Four circles. Something shifted.', 'Five. Halfway to a tile that doesn’t exist.', 'Six circles.', 'Seven.', 'Eight circles. The lights are listening.', 'Nine. A real set stops here.'][n]); if (n >= 10) loose = Math.max(loose, .001); return; }
    if (g.q[4]) say(g.q[4]); if (g.q[5]) secret(g.q[5], g);
  }
  let fade = 0;
  const shown = (x, z) => { const a = Math.abs(turn(Math.atan2(-(x - me.x), -(z - me.z)) - me.yaw)), n = Math.hypot(x - me.x, z - me.z); if (a > Math.atan(Math.tan(view.f / 2) * view.w / view.h) + .12) return false; for (let t = .4; t < n - .3; t += .3) if (kind(me.x + (x - me.x) * t / n, me.z + (z - me.z) * t / n) === '#') return false; return true; };
  function others(){ for (const q of people){ if (q.far){ if (Math.hypot(q.x - me.x, q.z - me.z) < 15) q.gone = true; else if (q.gone && !shown(q.x, q.z)) q.gone = false; } else if (!shown(q.x, q.z)) q.yaw = Math.atan2(me.x - q.x, me.z - q.z); } }

  /* ── walking ── */
  let spot = null, over = null, ask = null, entering = null, white = 0, hum = 1;
  function step(dt){
    let busy = false; others(); if (fade > 0){ fade = Math.max(0, fade - dt * .9); white = fade; busy = true; } if (loose > 0 && loose < 1){ loose = Math.min(1, loose + dt * .16); busy = true; } if (loose) busy = true;
    const lowest = Math.min(stature, (high(me.x, me.z) || 7) - me.y - (climbing ? .16 : .32)); if (Math.abs(lowest - low) > .002){ low += (lowest - low) * Math.min(1, dt * 4); busy = true; }
    if (climbing){                                    /* up the stairs, lift the hatch, through */
      const c = climbing; c.t += dt; const m = clamp(c.t / .45, 0, 1), n = clamp((c.t - .45) / 2.1, 0, 1), x = 31.72; me.x = m < 1 ? c.x + (x - c.x) * m : x + n * 1.5; me.z = c.z + (28.6 - c.z) * m; me.y = clamp((me.x - 32.0) / 1.935, 0, 1) * 2.6; me.bob += dt * 6; me.yaw += turn(-Math.PI / 2 - me.yaw) * Math.min(1, dt * 7); me.pitch += ((n > .3 ? .5 : .16) - me.pitch) * Math.min(1, dt * 3); white = clamp((c.t - 2.1) / .4, 0, 1);
      if (c.t > 2.6 && (past || c.t > 9)) move(c.to, opened ? 'Over the ceiling. The door is still open.' : 'Over the ceiling. There is a door up here, and a keypad.'); return true;
    }
    if (entering){
      const d = entering, k = (entering.t += dt); d.open = clamp(k / .85, 0, 1); d.open *= d.open * (3 - 2 * d.open); const m = clamp((k - .45) / .9, 0, 1); if (!d.t0 || k < d.t0) d.from = [me.x, me.z]; d.t0 = k; me.x = d.from[0] + (d.c[0] - d.n[0] * .07 - d.from[0]) * m; me.z = d.from[1] + (d.c[1] - d.n[1] * .07 - d.from[1]) * m; white = clamp((k - .7) / .6, 0, 1);
      if (d.gate){ if (k > 1.32 && (past || !side(d.to[1]) || k > 9)){ entering = null; d.open = 0; move(d.to, d.says); } return true; }
      if (k > 1.32 && !d.gone){ d.gone = true; d.link.click(); setTimeout(() => { if (entering === d) api.back(); }, 1800); } return k < 1.6;
    }
    const K = k => keys.has(k) ? 1 : 0, f = clamp(K('f') - K('b') - stick.y, -1, 1), g = K('sr') - K('sl'), r = clamp(K('r') - K('l') + stick.x * .9, -1, 1), fast = K('run') ? 4.4 : 2.5, ease = Math.min(1, dt * 11);
    if (!me.path && !me.look){ me.v += (f * fast - me.v) * ease; me.s += (g * fast * .8 - me.s) * ease; if (Math.abs(me.v) < .02) me.v = 0; if (Math.abs(me.s) < .02) me.s = 0; } else me.v = me.s = 0;
    if (at.lx || at.ly){ const k = 1 - Math.exp(-dt * 24), x = at.lx * k, y = at.ly * k; at.lx -= x; at.ly -= y; me.yaw += x; me.pitch = clamp(me.pitch + y, -1.35, 1.2); if (Math.abs(at.lx) + Math.abs(at.ly) < 3e-4) at.lx = at.ly = 0; busy = true; }      /* a drag, caught up with smoothly */
    me.turn += (r * 1.7 - me.turn) * ease; if (Math.abs(me.turn) < .01) me.turn = 0; if (!me.path) me.pace = 0;
    if (me.auto && !me.path && !me.look) me.auto = false;       /* being shown through a door: the keys can wait */
    if (!me.auto && (f || g || r || me.v || me.s || me.turn)){
      if (f || g || r) me.path = me.goal = me.look = null; busy = true; me.yaw -= me.turn * dt; const sn = Math.sin(me.yaw), cs = Math.cos(me.yaw), dx = (-sn * me.v + cs * me.s) * dt, dz = (-cs * me.v - sn * me.s) * dt, x0 = me.x, z0 = me.z, n = Math.ceil(Math.hypot(dx, dz) / .1) || 1;
      for (let i = 0; i < n; i++){ if (clear(me.x + dx / n, me.z)) me.x += dx / n; if (clear(me.x, me.z + dz / n)) me.z += dz / n; } me.bob += Math.hypot(me.x - x0, me.z - z0) * 2.4;
      if (f > .5 && Math.hypot(me.x - x0, me.z - z0) < .35 * Math.hypot(dx, dz)){                       /* walking into a door is opening it (not the nine: those leave the page) */
        const d = gates.find(d => Math.hypot(d.c[0] - me.x, d.c[1] - me.z) < .75 && -sn * d.n[0] - cs * d.n[1] > .75); if (d){ go(d.stand, d); me.auto = true; } else if (Math.hypot(me.x - 31.8, me.z - 28.6) < .7 && -sn > .75) secret('up', { climb:climbs.find(c => c.key === 'up') }); }
    } else if (me.path){
      busy = true; const [x, z] = me.path[0], dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), end = me.path.length === 1;
      if (d < (end ? .06 : .35)){ me.path.shift(); if (!me.path.length){ me.path = null; if (me.goal) me.look = me.goal; me.goal = null; } }
      else { const want = Math.atan2(-dx, -dz), off = turn(want - me.yaw); me.veer += ((d > .3 && !me.free ? clamp(off * 4, -2.5, 2.5) : 0) - me.veer) * Math.min(1, dt * 9); me.yaw += me.veer * dt; me.pace += ((me.path.length > 2 || d > 6 ? 3.9 : 2.9) - me.pace) * Math.min(1, dt * 5); const s = Math.min(d, me.pace * dt * (me.free ? 1 : clamp(1.25 - Math.abs(off) / 1.3, .12, 1)) * (end ? clamp(d / .7, .3, 1) : 1)); me.x += dx / d * s; me.z += dz / d * s; me.bob += s * 3.4; }
    } else if (me.look){                              /* turn to face the door, then open it */
      busy = true; const g = me.look.meet, off = turn((g ? Math.atan2(-(g.x - me.x), -(g.z - me.z)) : Math.atan2(-me.look.n[0], -me.look.n[1])) - me.yaw); me.yaw += clamp(off * 7, -3.2, 3.2) * dt; if (Math.abs(off) < .06 && g){ me.look = null; meet(g); } else if (Math.abs(off) < .05){ const d = me.look; me.look = null; if (d.key === 'lock' && !opened){ say('It is locked. There is a keypad beside it.'); keypad(); } else { if (d.gate && side(d.to[1])) far(); entering = d; d.t = 0; } }
    }
    if ((me.path || me.look) && !me.free){ const d = (-.05 - me.pitch) * Math.min(1, dt * 2.5); if (Math.abs(d) > 1e-4) me.pitch += d; }
    return busy;
  }

  /* ── a frame ── */
  const buf = {}; function fit(){
    const b = host.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 1.5), w = Math.max(2, Math.round(b.width * k)), h = Math.max(2, Math.round(b.height * k)); view.w = b.width; view.h = b.height; view.f = b.width < b.height * 1.15 ? 1.22 : Math.min(1.02, 2 * Math.atan(1 / (b.width / b.height))); if (cv.width === w && cv.height === h && buf.f && buf.k === tape) return; buf.k = tape;
    cv.width = w; cv.height = h; const s = Math.min(1, (tape ? 760 : 1700) / w); buf.w = Math.round(w * s); buf.h = Math.round(h * s); ['f', 'g'].forEach(k => buf[k] && gl.deleteFramebuffer(buf[k])); ['c', 'd'].forEach(k => buf[k] && gl.deleteRenderbuffer(buf[k])); if (buf.t) gl.deleteTexture(buf.t);
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = (fmt, a) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, buf.w, buf.h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); return r; };
    buf.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, buf.f); buf.c = rb(gl.RGBA8, gl.COLOR_ATTACHMENT0); buf.d = rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
    buf.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, buf.t); gl.texStorage2D(gl.TEXTURE_2D, 7, gl.RGBA8, Math.max(64, buf.w), Math.max(64, buf.h)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    buf.g = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, buf.g); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, buf.t, 0);
  }
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const put = (x, y, z, yaw, roll, w, h) => { const c = Math.cos(yaw), s = Math.sin(yaw), k = Math.cos(roll), q = Math.sin(roll); return new Float32Array([c * k * w, q * w, -s * k * w, 0, -c * q * h, k * h, s * q * h, 0, s, 0, c, 0, x, y, z, 1]); };
  const I = put(0, 0, 0, 0, 0, 1, 1), sun = () => night ? [1.9, 1.95, 2.05] : [1.36, 1.38, 1.55], TORN = mesh([0, 1].map(i => [[[-1.5, 0, 1.5], [1.5, 0, 1.5], [1.5, 0, -1.5], [-1.5, 0, -1.5]], [[i / 2, 1], [i / 2 + .5, 1], [i / 2 + .5, 0], [i / 2, 0]]]));
  function draw(t){
    fit(); clock(); if (tape) date(); const SUN = sun(), sway = tape ? [Math.sin(t * .9) * .006 + Math.sin(t * 2.3) * .003, Math.sin(t * 1.3 + 1) * .005] : [0, 0], f = 1 / Math.tan(view.f / 2), a = view.w / view.h, n = .05, r = 80, y = eye(), c = Math.cos(-me.yaw - sway[0]), s = Math.sin(-me.yaw - sway[0]), k = Math.cos(-me.pitch - sway[1]), q = Math.sin(-me.pitch - sway[1]), lean = tape ? .014 : .004;
    const proj = new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]), rx = new Float32Array([1, 0, 0, 0, 0, k, q, 0, 0, -q, k, 0, 0, 0, 0, 1]), ry = new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]), rz = new Float32Array([Math.cos(lean), Math.sin(lean), 0, 0, -Math.sin(lean), Math.cos(lean), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), tr = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -me.x, -y, -me.z, 1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buf.f); gl.viewport(0, 0, buf.w, buf.h); gl.clearColor(.2, .17, .07, 1); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const cam = mul(mul(mul(proj, rz), rx), mul(ry, tr)), fans = M.fans; gl.useProgram(P.p); gl.uniformMatrix4fv(P.cam, false, cam); gl.uniform1i(P.pic, 0); gl.uniform1i(P.light, 1); gl.uniform1f(P.hum, hum); gl.uniform1f(P.torch, torch); gl.uniform2f(P.res, buf.w, buf.h); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, lamp); gl.activeTexture(gl.TEXTURE0);
    const one = (g, tex, m, tint, baked = 0) => { gl.bindVertexArray(g.a); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniformMatrix4fv(P.at, false, m); gl.uniform4f(P.tint, tint[0], tint[1], tint[2], night ? .25 : 1); gl.uniform1f(P.baked, baked); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0); };
    shell.forEach(o => one(o.g, o.m, I, SUN, 1));
    M.lamps.forEach((l, n) => { if (!here(l[1])) return; const tired = n % 17 === 6 ? 1 - .45 * clamp((Math.sin(t * 2.1 + n) + Math.sin(t * 5.3 + n * 2)) * 1.4 - 1.5, 0, 1) : 1, lit = night ? l[3] : l[2], low = l[4] === 'floor', top = high(l[0], l[1]), up = low ? .012 : top - .012; one(floor, low ? T.trim : T.trim, new Float32Array([1.1, 0, 0, 0, 0, 1, 0, 0, 0, 0, .6, 0, l[0], low ? .006 : top - .006, l[1], 1]), [.5, .5, .42]); one(floor, lit ? glass : T.dead, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, .5, 0, l[0], up, l[1], 1]), lit ? [3.2 * hum * tired, 3.05 * hum * tired, 2.35 * hum * tired] : [.10, .095, .07]); });
    gl.useProgram(K.p); gl.uniformMatrix4fv(K.cam, false, cam); gl.uniform1i(K.pic, 0); gl.uniform1i(K.light, 1); gl.uniform1f(K.hum, hum); gl.uniform1f(K.baked, 2); gl.uniform4f(K.tint, SUN[0], SUN[1], SUN[2], night ? .25 : 1); gl.uniform1f(K.loose, loose); gl.uniform1f(K.t, t % 1000); gl.uniform1i(K.dark, night ? 1 : 0); gl.uniform1f(K.torch, torch); gl.uniform2f(K.res, buf.w, buf.h); gl.uniform2f(K.odd, odd, oddH); const pile = side(me.z) ? past : goods; if (pile) gl.bindVertexArray(pile.a);
    if (pile) pile.parts.forEach(([a, n], i) => { if (!n) return; gl.bindTexture(gl.TEXTURE_2D, sheets[i]); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, a * 4); });
    gl.useProgram(P.p);
    people.forEach(q => { if (q.gone || !here(q.z)) return; gl.bindVertexArray(body.a); gl.bindTexture(gl.TEXTURE_2D, sheets[1]); gl.uniformMatrix4fv(P.at, false, (m => { if (q.s !== 1) for (let i = 0; i < 12; i++) m[i] *= q.s; return m; })(put(q.x, q.y + loose * .2, q.z, q.yaw - Math.PI / 2, 0, 1, 1))); const k = q.far ? .05 : 1; gl.uniform4f(P.tint, q.lit[0] * k, q.lit[1] * k, q.lit[2] * k, night ? .25 : 1); gl.uniform1f(P.baked, 0); gl.drawArrays(gl.TRIANGLES, 0, body.n); });
    fans.forEach(q => { for (let i = 0; i < 5; i++){ const a = t * 1.1 + i * 1.2566, c = Math.cos(a), n = Math.sin(a); one(floor, T.dead, new Float32Array([c * 2.1, 0, n * 2.1, 0, 0, 1, 0, 0, -n * .3, .05, c * .3, 0, q[0] + c * 1.15, q[1], q[2] + n * 1.15, 1]), [.16, .14, .10]); } one(card, T.dead, put(q[0], q[1], q[2], me.yaw, 0, .09, 7 - q[1]), [.14, .12, .09]); });
    [...doors, ...gates].forEach(d => {
      if (!here(d.c[1]) || Math.hypot(d.c[0] - me.x, d.c[1] - me.z) > 40) return; const [u, v] = d.r, coat = d.paint || paint, L = d.lit, roll = -d.lean * Math.PI / 180, x = d.c[0], z = d.c[1], o = (k, e) => [x + u * k - d.n[0] * e, z + v * k - d.n[1] * e], hl = d === over ? 1.22 : 1, tint = L.map(q => q * hum * hl);
      const slant = (k, y) => [k * Math.cos(roll) - (y - d.up) * Math.sin(roll), d.up + k * Math.sin(roll) + (y - d.up) * Math.cos(roll)], slab = (k, y, w, h, e, dp, m, tn) => { const [q, v] = slant(k, y), [a, b] = o(q, e), p = put(a, v, b, d.yaw, roll, w, h); p[8] *= dp; p[10] *= dp; one(cube, m, p, tn); };
      slab(-d.w / 2 - .05, d.up, .10, d.h + .10, .03, .06, paint, tint); slab(d.w / 2 + .05, d.up, .10, d.h + .10, .03, .06, paint, tint); slab(0, d.up + d.h, d.w + .004, .10, .03, .058, paint, tint);
      { const [a, b] = o(0, .004); one(card, T.one, put(a, d.up, b, d.yaw, roll, d.w, d.h), d.open ? [3, 2.95, 2.6] : [.02, .015, .005]); }
      const [a, b] = o(-d.w / 2 * Math.cos(roll), .006), sw = d.open * 1.75, y0 = d.up - d.w / 2 * Math.sin(roll), m = put(a, y0, b, d.yaw - sw, roll, 1, 1), dim = tint.map(q => q * (1 - d.open * .35)); one(d.leaf, coat, m, dim);
      const kn = new Float32Array(m), kx = d.w - Math.min(.075, d.w * .1), ky = Math.min(1, d.h * .47), kz = .085, kr = .031; for (let i = 0; i < 3; i++) kn[12 + i] += m[i] * kx + m[4 + i] * ky + m[8 + i] * kz; for (let i = 0; i < 12; i++) if (i % 4 < 3) kn[i] *= kr; one(ball, T.brass, kn, dim.map(q => q * 1.25)); const ks = new Float32Array(m); for (let i = 0; i < 3; i++){ ks[12 + i] += m[i] * kx + m[4 + i] * (ky - .012) + m[8 + i] * .058; ks[i] *= .024; ks[4 + i] *= .024; ks[8 + i] *= .05; } one(cube, T.brass, ks, dim);
      if (d.tag && !(d.open && d.ty < d.up + d.h)){ const e = d.ty < d.up + d.h ? .05 : .012; slab(0, d.ty, d.tw, d.th, e, .024, T.ivory, tint.map(q => q * 1.05)); const [q, v] = slant(0, d.ty), [a, b] = o(q, e + .0135); one(card, d.tag, put(a, v, b, d.yaw, roll, d.tw, d.th), tint.map(q => q * 1.12 + .03)); }
    });
    M.clocks.forEach(([x, y, h, r, yaw]) => { if (here(y)) one(card, T.clock, put(x, h - r, y, yaw, 0, r * 2, r * 2), glow(x + Math.sin(yaw) * .4, y + Math.cos(yaw) * .4).map(q => q * hum * 1.05)); });
    gl.disable(gl.CULL_FACE); scraps.forEach(n => { if (!here(n.z) || Math.hypot(n.x - me.x, n.z - me.z) > 22) return; const L = glow(n.x + Math.sin(n.yaw) * .5, n.z + Math.cos(n.yaw) * .5), hl = ask && ask.scrap === n ? 1.6 : 1.15; one(card, n.t, put(n.x + Math.sin(n.yaw) * .016, n.y, n.z + Math.cos(n.yaw) * .016, n.yaw, n.w > .5 ? 0 : .07, n.w, n.h), L.map(q => (q + .035) * hl)); });
    boards.forEach(b => { if (!here(b.z) || Math.hypot(b.x - me.x, b.z - me.z) > 16) return; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); one(card, b.t, put(b.x, b.y, b.z, b.yaw, 0, b.w, b.h), glow(b.x, b.z + .5).map(q => q * .8)); gl.disable(gl.BLEND); });
    if (side(me.z) && me.x > 50){ const L = glow(55.4, 72); one(card, banner, put(55.97, 1.68, 72, -Math.PI / 2, 0, 2.55, .877), L.map(q => q * 1.25)); M.balloons.forEach(([x, z, y, c], i) => { const b = y + Math.sin(t * .8 + i * 1.7) * .04, m = put(x + Math.sin(t * .5 + i) * .03, b, z, 0, 0, 1, 1); for (let k = 0; k < 12; k++) m[k] *= k > 3 && k < 8 ? .19 : .16; one(ball, HUES[c], m, L.map(q => q * 1.3)); one(card, T.white, put(x, .02, z, me.yaw, 0, .006, b - .2), L); }); }
    if (climbing && climbing.t > 1.2) { const k = clamp((climbing.t - 1.2) / .7, 0, 1) * .88; one(floor, T.one, new Float32Array([k, 0, 0, 0, 0, 1, 0, 0, 0, 0, .88, 0, 33.42, 2.53, 28.6, 1]), [.004, .003, .002]); }
    if (dealt && !side(me.z)) one(dealt.g, faces, loose ? put(0, loose * (.62 + .03 * Math.sin(t * .6)), 0, 0, 0, 1, 1) : I, dealt.lit[night ? 1 : 0].map((q, i) => q * SUN[i] * hum));
    if (!side(me.z)) signs.forEach(g => { const L = glow(g.x + Math.sin(g.yaw) * .4, g.z + Math.cos(g.yaw) * .4).map(q => q * 1.05 + .05); const p = put(g.x, 2.2, g.z, g.yaw, g.lean * Math.PI / 180, g.w + .02, g.h + .02); p[8] *= .05; p[10] *= .05; one(cube, T.ivory, p, L.map(q => q * .9)); one(card, g.t, put(g.x + Math.sin(g.yaw) * .0265, 2.21, g.z + Math.cos(g.yaw) * .0265, g.yaw, g.lean * Math.PI / 180, g.w, g.h), L); one(card, rear.t, put(g.x - Math.sin(g.yaw) * .0265, 2.21, g.z - Math.cos(g.yaw) * .0265, g.yaw + Math.PI, -g.lean * Math.PI / 180, g.h * rear.k, g.h), L); for (const k of [-.42, .42]) one(card, T.dead, put(g.x + Math.cos(g.yaw) * g.w * k, 2.2 + g.h * .9, g.z - Math.sin(g.yaw) * g.w * k, g.yaw, 0, .012, H - 2.2 - g.h * .9), [.12, .11, .08]); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    M.torn.forEach(([x, z, i]) => { const L = glow(x, z); gl.bindVertexArray(TORN.a); gl.bindTexture(gl.TEXTURE_2D, T['w-torn']); gl.uniformMatrix4fv(P.at, false, put(x, .006, z, i * 1.57, 0, 1, 1)); gl.uniform4f(P.tint, L[0], L[1], L[2], 1); gl.uniform1f(P.baked, 0); gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, i * 12); });
    if (spot && !me.path) one(floor, ring, new Float32Array([.42, 0, 0, 0, 0, 1, 0, 0, 0, 0, .42, 0, spot[0], .012, spot[1], 1]), [1.2, 1.15, .9]);
    circles.forEach(c => { if (!c.got && Math.hypot(c.x - me.x, c.z - me.z) < 26) one(floor, shade, new Float32Array([.42, 0, 0, 0, 0, 1, 0, 0, 0, 0, .34, 0, c.x, .009, c.z, 1]), [0, 0, 0]); }); gl.depthMask(true);
    circles.forEach(c => { if (c.got || Math.hypot(c.x - me.x, c.z - me.z) > 26) return; const L = glow(c.x, c.z).map(q => q * 1.1 + .06), hl = ask && ask.c === c ? 1.5 : 1, w = c.i * 1.3 + .4 + loose * t * .4, y = .01 + loose * .5; one(TEN[c.i], faces, stand(c.x, y, c.z, w, .27, 0, .10), L.map(q => q * hl)); });
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, buf.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, buf.g); gl.blitFramebuffer(0, 0, buf.w, buf.h, 0, 0, buf.w, buf.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, buf.t); gl.generateMipmap(gl.TEXTURE_2D); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(Q.p); gl.uniform1i(Q.pic, 0); gl.uniform2f(Q.px, 1 / buf.w, 1 / buf.h); gl.uniform1f(Q.t, t % 97); gl.uniform1f(Q.white, white); gl.uniform1f(Q.tape, tape); gl.uniform2f(Q.res, cv.width, cv.height); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, stamp); gl.uniform1i(Q.stamp, 1); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(full); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ── running: all out while something moves, a few frames a second (the noise) when nothing does, none when you can't see it ── */
  let raf = 0, slow = 0, before = 0, visible = true, dead = false;
  function frame(t){
    const gone = Math.hypot(me.x - 31, me.z - 31) > 11; if (back.hidden === gone) back.hidden = !gone;
    raf = 0; if (dead || !visible || document.hidden) return; const dt = Math.min(.1, (t - before) / 1000 || .016); before = t; hum = 1 - .018 * (Math.sin(t / 1700) * .5 + .5) - (Math.sin(t / 5100) > .985 ? .03 : 0);
    const busy = step(dt); if (at.in && !at.touch && !at.drag && !entering) point(); draw(t / 1000); if (busy || at.down || tape) raf = requestAnimationFrame(frame); else slow = setTimeout(() => { raf = requestAnimationFrame(frame); }, 110);
  }
  function wake(){ if (raf || dead) return; clearTimeout(slow); before = performance.now() - 16; raf = requestAnimationFrame(frame); }
  function point(){ const h = under(at.x, at.y); over = h.door || null; ask = h.egg || null; spot = !over && !ask && h.floor ? near(h.spot) : null; cv.style.cursor = over || ask ? 'pointer' : 'default'; }

  /* ── hands ── */
  const place = e => { const b = cv.getBoundingClientRect(); at.x = e.clientX - b.left; at.y = e.clientY - b.top; at.nx = at.x / b.width * 2 - 1; at.ny = at.y / b.height * 2 - 1; };
  cv.addEventListener('pointerenter', e => { at.touch = e.pointerType === 'touch'; at.in = true; place(e); wake(); });
  cv.addEventListener('pointerleave', () => { at.in = false; over = spot = ask = null; wake(); });
  cv.addEventListener('pointerdown', e => { if (e.button) return; at.touch = e.pointerType === 'touch'; at.in = true; place(e); at.down = { x:e.clientX, yaw:me.yaw, y:e.clientY, pitch:me.pitch }; at.drag = false; try { cv.setPointerCapture(e.pointerId); } catch {} wake(); });
  cv.addEventListener('pointermove', e => { place(e); const d = at.down; if (d){ const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!at.drag && Math.hypot(dx, dy) > 5){ at.drag = true; d.lx = e.clientX; d.ly = e.clientY; over = ask = spot = null; cv.style.cursor = 'grabbing'; } if (at.drag && !entering && !climbing){ const way = at.touch ? 1 : -1, k = 2.1 / view.h; at.lx -= (e.clientX - d.lx) * k * way; at.ly += (e.clientY - d.ly) * k * way; d.lx = e.clientX; d.ly = e.clientY; me.free = true; } } wake(); });
  const up = e => { const d = at.down; at.down = null; if (d && !at.drag && e.type === 'pointerup' && !entering){ const h = under(at.x, at.y); if (h.door) go(h.door.stand, h.door); else if (h.egg){ const g = h.egg, n = Math.hypot(g.x - me.x, g.z - me.z), k = g.c ? .75 : Math.min(n, 1.3), p = near([g.x + (me.x - g.x) / n * k, g.z + (me.z - g.z) / n * k]); if (p) go(p, { meet:g }); } else if (h.spot){ const p = near(h.spot); if (p) go(p); } } at.drag = false; cv.style.cursor = 'default'; if (at.touch){ at.in = false; over = spot = null; } wake(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  let typed = ''; const KEY = { ArrowUp:'f', KeyW:'f', ArrowDown:'b', KeyS:'b', ArrowLeft:'l', KeyA:'sl', ArrowRight:'r', KeyD:'sr', KeyQ:'l', KeyE:'r', ShiftLeft:'run', ShiftRight:'run' };
  const press = e => { if (dead || e.ctrlKey || e.metaKey || e.altKey) return; const on_ = document.activeElement; if (on_ !== cv && !(at.in && (!on_ || on_ === document.body)) && !pad.contains(on_)) return; if (pad.contains(on_)) return; typed = (typed + (e.key.length === 1 ? e.key.toLowerCase() : '')).slice(-6); if (typed === 'noclip'){ typed = ''; ghost = !ghost; say(ghost ? 'noclip on. Mind the edges.' : 'noclip off.'); if (!ghost && !clear(me.x, me.z)){ const p = near([me.x, me.z]) || [31.05, 32.2]; me.x = p[0]; me.z = p[1]; } wake(); return; } if (!pad.hidden && /^\d$/.test(e.key)){ dial(e.key); return; } if (e.code === 'KeyH'){ move([31.05, 32.2, 0]); return; } if (e.code === 'KeyF'){ torch = torch ? 0 : 1; wake(); return; } const k = KEY[e.code]; if (k){ e.preventDefault(); keys.add(k); me.look = null; host.classList.add('li-moved'); wake(); } else if (e.key === 'Enter' && !entering){ const d = [...doors, ...gates].map(d => [Math.hypot(d.stand[0] - me.x, d.stand[1] - me.z), d]).sort((a, b) => a[0] - b[0])[0]; if (d && d[0] < 1.6){ e.preventDefault(); go(d[1].stand, d[1]); } } };
  const lift = e => keys.delete(KEY[e.code]), drop = () => keys.clear(); addEventListener('keydown', press); addEventListener('keyup', lift); addEventListener('blur', drop); cv.addEventListener('blur', drop); cv.addEventListener('dragstart', e => e.preventDefault());
  cv.tabIndex = 0; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'A small yellow room with corridors leading off it, and a door for each page. The building goes on a long way past them. The same pages are listed underneath.');
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (dead) return; const was = [me.x, me.z, me.yaw]; stop(); if (++lost < 4) setTimeout(() => { again = was; start(); }, 900); });
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }), ro = new ResizeObserver(wake); io.observe(host); ro.observe(host);
  /* a way back, once you've gone far enough to want one; and a stick, for thumbs */
  const back = document.createElement('button'); back.type = 'button'; back.className = 'li-back'; back.textContent = 'Back to the first room'; back.hidden = true; back.addEventListener('click', () => { pad.hidden = true; move([31.05, 32.2, 0]); });
  const thumb = document.createElement('div'); thumb.className = 'li-stick'; thumb.setAttribute('aria-hidden', 'true'); thumb.innerHTML = '<i></i>';
  const push = e => { const b = thumb.getBoundingClientRect(), x = (e.clientX - b.left - b.width / 2) / b.width * 2.4, y = (e.clientY - b.top - b.height / 2) / b.height * 2.4, l = Math.max(1, Math.hypot(x, y)); stick.x = Math.abs(x / l) < .16 ? 0 : x / l; stick.y = Math.abs(y / l) < .16 ? 0 : y / l; thumb.firstChild.style.transform = 'translate(' + x / l * 1.6 + 'rem,' + y / l * 1.6 + 'rem)'; host.classList.add('li-moved'); wake(); }, let_go = () => { stick.x = stick.y = 0; thumb.firstChild.style.transform = ''; wake(); };
  thumb.addEventListener('pointerdown', e => { try { thumb.setPointerCapture(e.pointerId); } catch {} push(e); }); thumb.addEventListener('pointermove', e => { if (e.buttons || e.pressure) push(e); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(k => thumb.addEventListener(k, let_go));
  host.append(cv, words, back, thumb, pad); wake(); setTimeout(() => { if (!dead) far(); }, 2500);
  const api = { night:began, wake, set tape(v){ if (v !== tape){ tape = v; wake(); } }, lights, me, doors, gates, climbs, scraps, move, far, get past(){ return past; }, get code(){ return code; }, secret, dial, go, under, meet, circles, people, block, clear, route, M, state:() => ({ say:words.textContent, x:me.x, z:me.z, yaw:me.yaw, path:me.path && me.path.length, entering:entering && (entering.gate ? 'gate' : entering.page), climbing:!!climbing }),
    changed(){ const q = people.find(q => !q.far && q.s === 1 && !q.met && Math.random() < .3); if (q){ q.x += (me.x - q.x) * .12; q.z += (me.z - q.z) * .12; if (!clear(q.x, q.z)){ q.x -= (me.x - q.x) * .13; q.z -= (me.z - q.z) * .13; } return; } const t = pick(M.movable.filter(m => m[0] !== odd)); odd = t[0]; oddH = t[1]; },
    back(){ if (entering){ entering.open = 0; entering.gone = false; entering = null; white = 0; Object.assign(me, { x:31.05, z:32.2, yaw:0, path:null, goal:null, look:null }); } wake(); },
    end(){ dead = true; removeEventListener('keydown', press); removeEventListener('keyup', lift); removeEventListener('blur', drop); cancelAnimationFrame(raf); clearTimeout(slow); io.disconnect(); ro.disconnect(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
  return api;
}

/* ── the lights, if you want to hear them (tt.hum): mains hum and a little fizz, made here, quiet; browsers want a click first ── */
let ear = null, lost = 0, again = null;
function buzz(){
  const want = on && opt('tt.hum') && !document.hidden && root.dataset.pg === 'home' && !!walk; if (!want){ if (ear){ ear.g.gain.setTargetAtTime(0, ear.c.currentTime, .15); const c = ear.c; ear = null; setTimeout(() => c.close(), 700); } return; }
  if (ear) return void ear.c.resume(); const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = new A(), g = c.createGain(), f = c.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 1500; f.connect(g); g.connect(c.destination);
  for (const [hz, v, k] of [[100, .5, 'sawtooth'], [200, .28, 'sine'], [300.6, .14, 'triangle'], [1201, .018, 'sawtooth']]){ const o = c.createOscillator(), a = c.createGain(); o.type = k; o.frequency.value = hz; a.gain.value = v; o.connect(a); a.connect(f); o.start(); }
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (Math.sin(i / c.sampleRate * 628.3) ** 8); const n = c.createBufferSource(), a = c.createGain(); n.buffer = b; n.loop = true; a.gain.value = .22; n.connect(a); a.connect(f); n.start(); g.gain.setTargetAtTime(.035, c.currentTime, .6); ear = { c, g };
}
addEventListener('pointerdown', () => { if (on) buzz(); }, { passive:true });

/* ── coming and going ── */
async function start(){
  const nav = document.querySelector('.hubnav'), list = nav && nav.querySelector('.qtiles'); if (!on || walk || starting || !list || tiles().length < 9) return; if (calm()){ root.dataset.li = 'still'; return; } delete root.dataset.li;
  const me = ++starting, host = document.createElement('div'); host.className = 'li-walk'; list.before(host); let w = null;
  try { w = await build(host); } catch (e){ console.warn('Liminal: no walking today.', e); }
  if (me !== starting || !on || !w){ if (w) w.end(); host.remove(); if (me === starting){ starting = 0; if (on) root.dataset.li = 'still'; } return; }
  starting = 0; walk = w; if (again){ const a = again; again = null; w.far().then(() => { if (walk === w) w.move(a); }); } walk.host = host; root.dataset.li = 'walk'; buzz(); if (typeof window.__liminal === 'object') window.__liminal.walk = w;
}
function stop(){ starting = 0; if (ear){ ear.c.close(); ear = null; } if (walk){ walk.end(); walk.host.remove(); walk = null; } document.querySelectorAll('.li-walk').forEach(h => h.remove()); delete root.dataset.li; }
function seen(){
  if (!on) return; buzz(); if (!document.hidden){ if (walk) walk.wake(); return; }
  if (walk) walk.changed();
  else if (tiles().length < 9){ const was = root.dataset.room || '', next = ROOMS.filter(r => r !== was && r !== last); last = was; root.dataset.room = pick(next); }
}
function look(){
  const want = root.dataset.skin === 'liminal';
  if (want !== on){ on = want; if (!on){ stop(); delete root.dataset.room; return; } }
  if (!on) return; if (walk && (calm() || walk.night !== (root.dataset.mode === 'dark'))) stop(); if (walk) walk.tape = opt('tt.footage') ? 1 : 0; buzz(); start();
}
document.addEventListener('visibilitychange', seen); addEventListener('pageshow', e => { if (e.persisted && walk) walk.back(); }); addEventListener('tt:look', look);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', look); look();
})();

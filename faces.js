/* A picture for everyone who hasn't added one (the owner, 14 December 2026: "each fully unique, like the absolut vodka
   bottles"). It's worked out from the part of the person's school address before the @ (their name, and a number when two share one), so it's always the same one for them, on every page and
   device, and nobody else's comes out alike. One of fourteen layouts, one of thirty palettes, and every angle, size,
   pattern and colour inside it drawn from the same seed. Nothing is stored or fetched: it's a small SVG made here.
     FACE(email, colour)       → an address for an <img>.  colour (their card's, if they chose one) becomes the main colour
     FACE.img(email, colour)   → the <img>, for a long list: it's drawn when it comes near the screen, once FACE.watch(list) is called
     FACE.svg(email, colour)   → the drawing itself
   Changing anything in here changes everyone's picture, so leave the order of the random calls alone. */
(() => {
  const PALETTES = ['F4EBD9 E4572E 17324D F3A712 76B6A4', 'FF5A5F FFB400 007A87 F7F3E9 232528', '2D1E5F F25CA2 FFC94A 3DD6D0 FBF3E4', '0B3954 BFD7EA FF6663 E0FF4F FDFCF5', '1B4332 95D5B2 F9C74F F3722C FBF5E6',
    '3A0CA3 4CC9F0 F72585 FFE066 F8F7FF', '264653 2A9D8F E9C46A E76F51 FAF3E3', '540B0E E09F3E FFF3B0 9E2A2B 335C67', '006BA6 FFBC42 D81159 8F2D56 F2F6F7', '111111 F6F1E7 E63946 457B9D F4C95D',
    '5F0F40 FB8B24 E36414 0F4C5C FFEFD6', '00A6A6 EFCA08 F49F0A FBF7EA 1C2B3A', '7209B7 FF9E00 FFF1D0 06D6A0 10002B', 'D8E2DC FFCAD4 F4ACB7 9D8189 3D2C3F', 'C9F29B 2B59C3 FF6F59 254441 FFF8F0',
    'F9DBBD FFA5AB DA627D A53860 450920', '0D1B2A 1B98E0 E8F1F2 F25F5C FFE066', 'FFCDB2 B5838D 6D6875 E5989B 2C2A4A', '386641 A7C957 F2E8CF BC4749 1F2F23', 'FF7F11 BEB7A4 262626 FFFFFC 3F88C5',
    '8338EC 3A86FF FF006E FB5607 FFBE0B', 'F1FAEE A8DADC 457B9D 1D3557 E63946', '004E64 00A5CF 9FFFCB 25A18E FFF6E0', 'EE6C4D F8F4E8 293241 98C1D9 3D5A80', '6A4C93 FFCA3A 8AC926 FF595E 1982C4',
    'F7CAD0 FF477E 0A2342 2CA58D FFF9EC', 'B8F2E6 5E6472 FFA69E FAF3DD 2F3E46', 'EDC531 F08A4B 2B2D42 EF233C EDF2F4', '0E7C7B 17BEBB D4F4DD D62246 4B1D3F', 'F5E663 FFAD69 9C3848 47A8BD 1E3888']
    .map(p => p.split(' ').map(c => '#' + c));
  const TAU = Math.PI * 2, n = v => String(+v.toFixed(1));
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), light = c => { const [r, g, b] = rgb(c); return r * .3 + g * .59 + b * .11; };
  const apart = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(...x.map((v, i) => v - y[i])); };

  /* the same numbers every time from the same words (sfc32, seeded by a 128-bit mix of them) */
  function randomFrom(s){
    let h = [1779033703, 3144134277, 1013904242, 2773480762];
    for (let i = 0; i < s.length; i++){ const k = s.charCodeAt(i); h = [h[1] ^ Math.imul(h[0] ^ k, 597399067), h[2] ^ Math.imul(h[1] ^ k, 2869860233), h[3] ^ Math.imul(h[2] ^ k, 951274213), h[0] ^ Math.imul(h[3] ^ k, 2716044179)]; }
    let [a, b, c, d] = h;
    const next = () => { a |= 0; b |= 0; c |= 0; d |= 0; const t = (a + b | 0) + d | 0; d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = (c << 21 | c >>> 11) + t | 0; return (t >>> 0) / 4294967296; };
    for (let i = 0; i < 20; i++) next();
    return next;
  }

  function draw(seed, lead){
    const rnd = randomFrom(seed), R = (a, b) => a + rnd() * (b - a), I = (a, b) => Math.floor(R(a, b + 1)), pick = a => a[Math.floor(rnd() * a.length)], maybe = p => rnd() < p;
    const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    /* their palette: the ground, then the colour that stands out most from it, then the rest */
    let P = mix(pick(PALETTES)); if (lead) P = [lead, ...P.filter(c => apart(c, lead) > 70)];
    const ground = P[0], rest = P.slice(1).sort((x, y) => Math.abs(light(y) - light(ground)) - Math.abs(light(x) - light(ground)));
    const C = i => rest[i % rest.length], any = () => pick(rest), all = [ground, ...rest];
    const defs = [], def = (make) => { const id = 'd' + defs.length; defs.push(make(id)); return 'url(#' + id + ')'; };

    const circle = (x, y, r, f, more = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${f}" ${more}/>`;
    const ring = (x, y, r, w, f) => circle(x, y, r, 'none', `stroke="${f}" stroke-width="${n(w)}"`);
    const rect = (x, y, w, h, f, more = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${f}" ${more}/>`;
    const path = (d, f, more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
    const turn = (deg, inner, x = 50, y = 50) => `<g transform="rotate(${n(deg)} ${n(x)} ${n(y)})">${inner}</g>`;
    const poly = (pts, f) => path('M' + pts.map(p => n(p[0]) + ' ' + n(p[1])).join('L') + 'Z', f);
    const half = (x, y, r, deg, f) => turn(deg, path(`M${n(x - r)} ${n(y)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}Z`, f), x, y);
    /* fills: a gradient between two colours, or a small repeating pattern */
    const fade = (a, b) => def(id => maybe(.65) ? `<linearGradient id="${id}" gradientTransform="rotate(${I(0, 7) * 45} .5 .5)"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
      : `<radialGradient id="${id}" cx="${n(R(.2, .8))}" cy="${n(R(.2, .8))}" r=".8"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`);
    const weave = (a, b) => def(id => {
      const s = R(6, 13), w = s * R(.3, .55), kind = I(0, 6), inner = [
        () => rect(0, 0, w, s, b), () => circle(s / 2, s / 2, w * .7, b), () => rect(0, 0, s / 2, s / 2, b) + rect(s / 2, s / 2, s / 2, s / 2, b),
        () => path(`M0 ${n(s * .75)}L${n(s / 2)} ${n(s * .25)}L${n(s)} ${n(s * .75)}`, 'none', `stroke="${b}" stroke-width="${n(w * .6)}"`),
        () => rect(s * .4, s * .15, s * .2, s * .7, b) + rect(s * .15, s * .4, s * .7, s * .2, b), () => ring(s / 2, s / 2, s * .32, w * .35, b), () => path(`M0 ${n(s)}L${n(s / 2)} 0L${n(s)} ${n(s)}Z`, b)][kind]();
      return `<pattern id="${id}" width="${n(s)}" height="${n(s)}" patternUnits="userSpaceOnUse" patternTransform="rotate(${I(0, 11) * 15})">${a ? rect(0, 0, s, s, a) : ''}${inner}</pattern>`;
    });
    const fill = (c = any()) => { const k = rnd(), o = pick(all.filter(x => x !== c)); return k < .55 ? c : k < .78 ? fade(c, o) : weave(c, o); };
    /* a smooth closed line through points: paint, puddles */
    const smooth = pts => { const m = pts.length; let d = `M${n(pts[0][0])} ${n(pts[0][1])}`; for (let i = 0; i < m; i++){ const [a, b, c, e] = [-1, 0, 1, 2].map(k => pts[(i + k + m) % m]);
      d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`; } return d + 'Z'; };
    const splash = (x, y, r, f) => {
      const k = I(7, 12), pts = []; let o = '';
      for (let i = 0; i < 12; i++){ const t = i / 12 * TAU, q = r * R(.72, 1.02); pts.push([x + Math.cos(t) * q, y + Math.sin(t) * q]); }
      for (let i = 0; i < k; i++){ const t = (i + R(-.35, .35)) / k * TAU, q = r * R(1.05, 1.8), b = r * R(.07, .19), w = b * R(.5, .9), c = Math.cos(t), z = Math.sin(t), at = (d, v) => n(x + c * d - z * v) + ' ' + n(y + z * d + c * v);
        o += path(`M${at(r * .6, r * .3)}Q${at(r * .95, w)} ${at(q, w)}L${at(q, -w)}Q${at(r * .95, -w)} ${at(r * .6, -r * .3)}Z`, f) + circle(x + c * q, y + z * q, b, f);
        if (maybe(.5)){ const far = q + r * R(.25, .7); o += circle(x + c * far, y + z * far, b * R(.35, .9), f); } }
      return path(smooth(pts), f) + o;
    };
    const squiggle = (x, y, w, f) => { const k = I(2, 4), s = w / k, a = s * R(.5, 1); let d = `M${n(x - w / 2)} ${n(y)}`; for (let i = 0; i < k; i++) d += `q${n(s / 2)} ${n(i % 2 ? a : -a)} ${n(s)} 0`; return turn(R(0, 360), path(d, 'none', `stroke="${f}" stroke-width="${n(R(3, 5))}" stroke-linecap="round"`), x, y); };

    const LAYOUTS = [
      /* rays from a point, with a sun on it */
      () => { const k = I(6, 13), x = R(15, 85), y = R(15, 85), t0 = rnd(), two = maybe(.5); let o = '';
        for (let i = 0; i < k; i++){ const a = (i + t0) / k * TAU, b = a + TAU / k / 2; o += poly([[x, y], [x + Math.cos(a) * 160, y + Math.sin(a) * 160], [x + Math.cos(b) * 160, y + Math.sin(b) * 160]], two && i % 2 ? C(2) : C(0)); }
        return o + circle(x, y, R(15, 28), fill(C(1))) + (maybe(.6) ? ring(x, y, R(30, 40), R(2, 5), C(3)) : ''); },
      /* rings, cut in half and turned inside out */
      () => { const k = I(4, 7), x = R(30, 70), y = R(30, 70), step = R(9, 15), cut = def(id => `<clipPath id="${id}"><rect x="50" y="-60" width="120" height="220" transform="rotate(${I(0, 23) * 15} 50 50)"/></clipPath>`), off = maybe(.5) ? step / 2 : 0;
        const set = (s, d) => { let o = ''; for (let i = k; i > 0; i--) o += circle(x, y, i * step + d, s[i % s.length]); return o; };
        return set(all, 0) + `<g clip-path="${cut}">${rect(-20, -20, 140, 140, C(0))}${set(all.slice().reverse(), off)}</g>`; },
      /* tiles of quarter circles, leaves and triangles */
      () => { const g = pick([2, 3, 3, 4]), s = 100 / g; let o = ''; const ink = mix(all);
        for (let i = 0; i < g; i++) for (let j = 0; j < g; j++){ const x = i * s, y = j * s, b = pick(ink), f = pick(ink.filter(c => c !== b)), e = pick(ink.filter(c => c !== b && c !== f)), q = I(0, 3) * 90, m = [x + s / 2, y + s / 2];
          o += rect(x, y, s + .3, s + .3, b) + turn(q, [() => path(`M${n(x)} ${n(y)}h${n(s)}A${n(s)} ${n(s)} 0 0 1 ${n(x)} ${n(y + s)}Z`, f), () => path(`M${n(x)} ${n(y)}A${n(s)} ${n(s)} 0 0 1 ${n(x + s)} ${n(y + s)}A${n(s)} ${n(s)} 0 0 1 ${n(x)} ${n(y)}Z`, f),
            () => poly([[x, y], [x + s, y], [x, y + s]], f), () => circle(...m, s * .34, f) + (maybe(.5) ? circle(...m, s * .15, e) : ''), () => path(`M${n(x)} ${n(y)}h${n(s)}A${n(s)} ${n(s)} 0 0 1 ${n(x)} ${n(y + s)}Z`, f) + path(`M${n(x)} ${n(y)}h${n(s * .55)}A${n(s * .55)} ${n(s * .55)} 0 0 1 ${n(x)} ${n(y + s * .55)}Z`, e),
            () => path(`M${n(x)} ${n(y)}A${n(s / 2)} ${n(s / 2)} 0 0 0 ${n(x + s)} ${n(y)}Z`, f) + path(`M${n(x)} ${n(y + s / 2)}A${n(s / 2)} ${n(s / 2)} 0 0 0 ${n(x + s)} ${n(y + s / 2)}Z`, e), () => rect(x, y, s / 3, s, f) + rect(x + s * 2 / 3, y, s / 3, s, e)][I(0, 6)](), ...m); }
        return o; },
      /* stripes of every width, and something standing in front */
      () => { let o = '', x = -40, last = ''; while (x < 140){ const w = R(3, 18), c = pick(all.filter(z => z !== last)); o += rect(x, -40, w + .3, 180, c); last = c; x += w; }
        const X = R(30, 70), Y = R(30, 70), r = R(20, 32); o = turn(I(0, 11) * 15, o); return o + (maybe(.5) ? circle(X, Y, r, fill()) + (maybe(.5) ? ring(X, Y, r + 5, 2.5, any()) : '') : half(X, Y, r * 1.25, R(0, 360), fill()) + circle(X + R(-18, 18), Y + R(-18, 18), r * .4, any())); },
      /* waves under a sun */
      () => { const k = I(4, 7), L = R(28, 60), A = R(4, 11); let o = circle(R(22, 78), R(16, 40), R(11, 22), fill(C(0))), last = ground;
        for (let i = 0; i < k; i++){ const y = 34 + i * (74 / k), c = pick(all.filter(z => z !== last)), p = R(0, L); let d = `M${n(-L - p)} ${n(y)}`; for (let x = -L - p, s = 1; x < 110; x += L / 2, s = -s) d += `q${n(L / 4)} ${n(A * s)} ${n(L / 2)} 0`; o += path(d + 'V130H-90Z', i && maybe(.18) ? weave(c, pick(all.filter(z => z !== c))) : c); last = c; }
        return turn(pick([0, 0, 0, 180, 90, 20, -20, 45]), o); },
      /* soft light with a crisp line drawing over it */
      () => { let o = ''; for (let i = 0; i < 4; i++){ const c = C(i), g = def(id => `<radialGradient id="${id}"><stop stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`); o += circle(R(0, 100), R(0, 100), R(45, 80), g); }
        const c = C(0), x = R(25, 75), y = R(25, 75), k = I(3, 7), g = R(4.5, 8), w = R(1.3, 2.8), line = (d, m = '') => path(d, 'none', `stroke="${c}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round" ${m}`), kind = I(0, 6), a = R(0, 360);
        if (kind === 0) for (let i = 1; i <= k; i++) o += ring(x, y, i * g + 4, w, c);
        if (kind === 1){ const rx = R(28, 40), ry = R(8, 18); for (let i = 0; i < k; i++) o += `<ellipse cx="50" cy="50" rx="${n(rx)}" ry="${n(ry)}" fill="none" stroke="${c}" stroke-width="${n(w)}" transform="rotate(${n(a + i * 180 / k)} 50 50)"/>`; }
        if (kind === 2){ const sides = I(3, 8), tw = R(-14, 14); for (let i = 1; i <= k; i++) o += line('M' + Array.from({ length:sides }, (_, q) => { const t = q / sides * TAU + (a + i * tw) / 57.3; return n(50 + Math.cos(t) * i * g) + ' ' + n(50 + Math.sin(t) * i * g); }).join('L') + 'Z'); }
        if (kind === 3){ const turns = R(2, 4.5), far = R(30, 44), sq = R(.6, 1); let d = ''; for (let i = 0; i <= 90; i++){ const t = i / 90 * turns * TAU, r = i / 90 * far; d += (i ? 'L' : 'M') + n(x / 2 + 25 + Math.cos(t) * r) + ' ' + n(y / 2 + 25 + Math.sin(t) * r * sq); } o += turn(a, line(d)); }
        if (kind === 4){ const A = R(6, 16), L = R(.8, 2.6), s = R(0, 6); let d = ''; for (let i = 0; i < k + 2; i++) for (let u = -5; u <= 105; u += 5) d += (u > -5 ? 'L' : 'M') + n(u) + ' ' + n(50 + (i - (k + 1) / 2) * g * 1.5 + Math.sin(u / 100 * L * TAU + s + i * .35) * A); o += turn(a, line(d)); }
        if (kind === 5){ const p = I(2, 5), q = p + I(1, 3), s = R(0, 6), r = R(30, 40); let d = ''; for (let i = 0; i < 160; i++){ const t = i / 160 * TAU; d += (i ? 'L' : 'M') + n(50 + Math.sin(p * t + s) * r) + ' ' + n(50 + Math.sin(q * t) * r); } o += turn(a, line(d + 'Z')); }
        if (kind === 6){ const p = I(5, 16), r = R(22, 32), e = R(3, 9); for (let j = 0; j < Math.min(3, k - 1); j++){ let d = ''; for (let i = 0; i < 180; i++){ const t = i / 180 * TAU, z = r * (1 - j * .3) + Math.sin(p * t + j) * e * (1 - j * .25); d += (i ? 'L' : 'M') + n(50 + Math.cos(t) * z) + ' ' + n(50 + Math.sin(t) * z); } o += line(d + 'Z'); } }
        return o; },
      /* paint, thrown */
      () => { let o = maybe(.5) ? rect(-1, -1, 102, 102, weave('', any())) : ''; const k = I(3, 5); for (let i = 0; i < k; i++) o += splash(R(8, 92), R(8, 92), R(11, 25) - i * 1.5, i === 1 ? fade(C(i), C(i + 1)) : C(i));
        for (let i = 0; i < 14; i++) o += circle(R(0, 100), R(0, 100), R(.7, 2.6), any()); return o; },
      /* shards of glass meeting at a point */
      () => { const k = I(7, 12), x = R(28, 72), y = R(28, 72), ts = Array.from({ length:k }, (_, i) => (i + R(.1, .9)) / k * TAU); let o = '', last = '';
        ts.forEach((t, i) => { const u = i + 1 < k ? ts[i + 1] : ts[0] + TAU, c = pick(all.filter(z => z !== last)); last = c; const p = [x, y], a = [x + Math.cos(t) * 170, y + Math.sin(t) * 170], b = [x + Math.cos(u) * 170, y + Math.sin(u) * 170]; o += poly([p, a, b], fill(c));
          if (maybe(.5)){ const q = R(.12, .3); o += poly([p, [x + (a[0] - x) * q, y + (a[1] - y) * q], [x + (b[0] - x) * q, y + (b[1] - y) * q]], pick(all.filter(z => z !== c))); } }); return o; },
      /* a flower, as many petals as it likes */
      () => { const k = I(5, 13), x = 50 + R(-8, 8), y = 50 + R(-8, 8), petal = (r, w, f, s) => { let o = ''; for (let i = 0; i < k; i++) o += turn((i + s) * 360 / k, `<ellipse cx="${n(x)}" cy="${n(y - r)}" rx="${n(w)}" ry="${n(r)}" fill="${f}"/>`, x, y); return o; };
        const w = Math.min(17, 115 / k); return (maybe(.45) ? rect(-1, -1, 102, 102, weave('', C(3))) : '') + petal(R(24, 31), w, C(0), 0) + petal(R(15, 21), w * R(.6, .95), C(1), maybe(.6) ? .5 : 0) + (maybe(.5) ? petal(R(8, 12), w * .45, C(2), 0) : '') + circle(x, y, R(5, 11), C(2)) + circle(x, y, R(2, 4), ground); },
      /* dots that swell across a big shape */
      () => { const s = R(8, 12.5), deg = R(0, 90), t = R(0, TAU), c = C(0); let o = '', dots = ''; o += maybe(.5) ? circle(R(25, 75), R(25, 75), R(26, 42), fill(C(1))) : half(50, 50, 62, R(0, 360), fill(C(1)));
        for (let i = -70; i < 72; i += s) for (let j = -70; j < 72; j += s){ if (i * i + j * j > 5200) continue; const v = (Math.cos(t) * i + Math.sin(t) * j) / 70, q = s * .55 * Math.max(0, Math.min(1, .5 + v)); if (q > .5) dots += `<circle cx="${n(50 + i)}" cy="${n(50 + j)}" r="${n(q)}"/>`; }
        return o + turn(deg, `<g fill="${c}">${dots}</g>`); },
      /* odds and ends, scattered */
      () => { let o = maybe(.6) ? rect(-1, -1, 102, 102, weave('', C(3))) : ''; const k = I(6, 9), t0 = R(0, TAU); for (let i = 0; i < k; i++){ const t = t0 + i * 2.4, r = 8 + i * 5.2, x = 50 + Math.cos(t) * r, y = 50 + Math.sin(t) * r, s = R(8, 16), c = C(i);
          o += [() => circle(x, y, s, fill(c)), () => ring(x, y, s * .8, s * .35, c), () => turn(R(0, 360), poly([[x, y - s], [x + s, y + s * .8], [x - s, y + s * .8]], fill(c)), x, y), () => squiggle(x, y, s * 2.4, c), () => half(x, y, s * 1.2, R(0, 360), fill(c)), () => turn(R(0, 90), rect(x - s * .25, y - s, s * .5, s * 2, c) + rect(x - s, y - s * .25, s * 2, s * .5, c), x, y), () => turn(R(0, 90), rect(x - s * .8, y - s * .8, s * 1.6, s * 1.6, fill(c)), x, y)][I(0, 6)](); } return o; },
      /* scales, row on row */
      () => { const k = I(3, 5), s = 100 / k, deep = I(2, 4); let o = ''; for (let j = -1; j < k * 2 + 2; j++) for (let i = -1; i <= k; i++){ const x = i * s + (j % 2 ? s : s / 2), y = j * s / 2, set = mix(all); for (let q = 0; q < deep; q++) o += circle(x, y, s / 2 * (1 - q / deep), set[q]); } return turn(pick([0, 0, 180, 90, 270]), o); },
      /* bars laid over bars */
      () => { const bars = (k, up) => { let o = ''; for (let i = 0; i < k; i++){ const w = R(5, 20), x = R(-5, 100), c = C(i + up); o += up ? rect(x, -40, w, 180, c, 'opacity=".86"') : rect(-40, x, 180, w, c, 'opacity=".86"'); } return o; };
        return turn(pick([0, 45, 30, -30, 15]), bars(I(3, 5), 0) + bars(I(3, 5), 1) + (maybe(.6) ? circle(R(30, 70), R(30, 70), R(10, 20), fill()) : '')); },
      /* a few big plain shapes, close together */
      () => { const x = R(35, 65), y = R(35, 65), t = R(0, 360); return half(x, y, R(34, 48), t, fill(C(0))) + half(x, y, R(24, 36), t + 180 + pick([0, 0, 90]), fill(C(1))) + circle(x + R(-26, 26), y + R(-26, 26), R(8, 16), fill(C(2))) + (maybe(.6) ? turn(t + pick([0, 45, 90]), rect(x - 60, y - R(2, 4), 120, R(4, 7), C(3)), x, y) : ''); }
    ];
    const art = pick(LAYOUTS)(), under = maybe(.3) ? fade(ground, any()) : ground;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200" preserveAspectRatio="xMidYMid slice"><defs>${defs.join('')}</defs>${rect(-1, -1, 102, 102, under)}${art}</svg>`;
  }

  const made = new Map(), seedOf = who => String(who || '').trim().toLowerCase().split('@')[0], leadOf = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c.toUpperCase() : '';
  const safe = s => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const FACE = window.FACE = (who, colour) => {
    const seed = seedOf(who), lead = leadOf(colour), key = seed + ' ' + lead;
    let u = made.get(key);
    if (!u) made.set(key, u = URL.createObjectURL(new Blob([draw(seed, lead)], { type:'image/svg+xml' })));
    return u;
  };
  FACE.svg = (who, colour) => draw(seedOf(who), leadOf(colour));
  FACE.img = (who, colour) => { const u = made.get(seedOf(who) + ' ' + leadOf(colour)); return '<img alt="" ' + (u ? 'src="' + u + '"' : 'data-face="' + safe(seedOf(who)) + '" data-lead="' + leadOf(colour) + '"') + '>'; };
  const fill = i => { i.src = FACE(i.dataset.face, i.dataset.lead); i.removeAttribute('data-face'); };
  let near;
  FACE.watch = root => {
    const all = root.querySelectorAll('img[data-face]'); if (!window.IntersectionObserver) return all.forEach(fill);
    if (near) near.disconnect();
    near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.target.dataset.face){ near.unobserve(e.target); fill(e.target); } }), { rootMargin:'400px' });
    all.forEach(i => near.observe(i));
  };
})();

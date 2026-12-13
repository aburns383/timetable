/* Vectorheart's two drawings that are more than bars: the one-circle tile (Mahjong) and the pencil (Notes), flat, in both
   palettes. node tools/vector/pieces.mjs -> images/vh/tile-<l|d>.svg, pencil-<l|d>.svg */
import fs from 'node:fs';
const M = { l:{ k:'#141414', r:'#e0262b', p:'#fbfaf6', g:'#cdc9bc' }, d:{ k:'#0a1033', r:'#ff6b1a', p:'#f2ecdc', g:'#2a44a6' } };
const c = (r, f, x = 300, y = 400) => `<circle cx='${x}' cy='${y}' r='${r}' fill='${f}'/>`, pol = (a, r) => [300 + r * Math.cos(a * Math.PI / 180), 400 + r * Math.sin(a * Math.PI / 180)].map(n => n.toFixed(1)).join(' ');
const wedge = (n, r0, r1, a0, share, f) => { let d = ''; for (let i = 0; i < n; i++){ const a = a0 + i * 360 / n, b = a + 360 / n * share; d += `M${pol(a, r0)}L${pol(a, r1)}A${r1} ${r1} 0 0 1 ${pol(b, r1)}L${pol(b, r0)}A${r0} ${r0} 0 0 0 ${pol(a, r0)}Z`; } return `<path d='${d}' fill='${f}'/>`; };
/* petals: a lens between two radii */
const petals = (n, r0, r1, w, f, off = 0) => { let s = ''; for (let i = 0; i < n; i++){ const m = (r0 + r1) / 2; s += `<path transform='rotate(${off + i * 360 / n} 300 400)' d='M300 ${400 - r1}L${300 + w} ${400 - m}L300 ${400 - r0}L${300 - w} ${400 - m}Z' fill='${f}'/>`; } return s; };
for (const m in M){ const { k, r, p, g } = M[m];
  fs.writeFileSync(`images/vh/tile-${m}.svg`, `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 600 800'><path d='M44 0H600V756L556 800H0V44Z' fill='${m === 'l' ? k : r}'/><path d='M56 16H584V749L549 784H16V56Z' fill='${p}'/><path d='M78 40H560V734L534 760H40V78Z' fill='none' stroke='${m === 'l' ? k : g}' stroke-width='4'/>`
    + c(236, m === 'l' ? k : g) + c(216, p) + wedge(48, 190, 208, 0, .5, m === 'l' ? k : g) + c(182, r) + petals(12, 116, 178, 15, p) + c(112, p) + c(104, m === 'l' ? k : g) + petals(8, 44, 100, 17, p, 22.5) + c(46, p) + c(36, r) + c(12, p) + `</svg>\n`);
  /* the pencil lies along x: its tip at 0, its body five bars, running off to the right */
  const H = 180, b = [.16, .2, .28, .2, .16], col = m === 'l' ? [k, r, r, k, g] : [g, r, r, p, g]; let y = 0, body = '';
  const cols = m === 'l' ? [k, r, p, r, k] : [g, r, p, r, g]; b.forEach((s, i) => { body += `<path d='M${i % 2 ? 300 : 276} ${y * H}H2400V${(y + s) * H}H${i % 2 ? 300 : 276}Z' fill='${cols[i]}'/>`; y += s; });
  fs.writeFileSync(`images/vh/pencil-${m}.svg`, `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 2400 ${H}'>${body}<path d='M0 ${H / 2}L312 0V${H}Z' fill='${m === 'l' ? g : p}'/><path d='M104 ${H / 2 - 30}L312 0V${H * .3}Z' fill='${p}'/><path d='M0 ${H / 2}L104 ${H / 2 - 30}V${H / 2 + 30}Z' fill='${m === 'l' ? k : r}'/></svg>\n`); }

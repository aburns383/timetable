/* The months' numbers for Vectorheart's Calendar, 1 to 12: heavy strokes with their corners cut at 45 degrees, meant to be
   stretched to the month's box (a mask: the page gives the colour). node tools/vector/months.mjs -> images/vh/m-<n>.svg */
import fs from 'node:fs';
const D = { 0:[[[1,0],[3,0],[4,1],[4,5],[3,6],[1,6],[0,5],[0,1],[1,0],[2,0]]], 1:[[[0,1],[1,0],[1.6,0],[1.6,6]],[[0,6],[3.2,6]]], 2:[[[0,0],[3,0],[4,1],[4,2],[3,3],[1,3],[0,4],[0,6],[4,6]]], 3:[[[0,0],[3,0],[4,1],[4,2],[3,3],[4,4],[4,5],[3,6],[0,6]],[[1,3],[3,3]]],
  4:[[[3,6],[3,0],[0,3],[0,4],[4,4]]], 5:[[[4,0],[0,0],[0,2.6],[3,2.6],[4,3.6],[4,5],[3,6],[0,6]]], 6:[[[4,0],[1,0],[0,1],[0,5],[1,6],[3,6],[4,5],[4,3.8],[3,2.8],[0,2.8]]], 7:[[[0,0],[4,0],[4,1.4],[1.6,3.8],[1.6,6]]],
  8:[[[1,0],[3,0],[4,1],[4,2],[3,3],[4,4],[4,5],[3,6],[1,6],[0,5],[0,4],[1,3],[0,2],[0,1],[1,0],[2,0]],[[1,3],[3,3]]], 9:[[[4,3.2],[1,3.2],[0,2.2],[0,1],[1,0],[3,0],[4,1],[4,5],[3,6],[0,6]]] };
const W = { 1:3.2 }, U = 100, S = 150;
for (let n = 1; n <= 12; n++){ let x = 0, d = '';
  for (const c of String(n)){ for (const l of D[c]) d += 'M' + l.map(p => Math.round((x + p[0]) * U) + ' ' + Math.round(p[1] * U)).join('L'); x += (W[c] || 4) + 2; }
  const w = (x - 2) * U + S, h = 6 * U + S;
  fs.writeFileSync('images/vh/m-' + n + '.svg', `<svg xmlns='http://www.w3.org/2000/svg' viewBox='${-S / 2} ${-S / 2} ${w} ${h}' preserveAspectRatio='none'><path d='${d}' fill='none' stroke='#000' stroke-width='${S}' stroke-linecap='square' stroke-linejoin='miter' stroke-miterlimit='3'/></svg>\n`); }

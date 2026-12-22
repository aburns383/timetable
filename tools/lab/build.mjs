/* The theme test window (tools/lab/theme-lab.html) as a folder that runs anywhere, with only the themes named.
   RUN  node tools/lab/build.mjs <out folder> liminal corp thermal */
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), [out, ...ids] = process.argv.slice(2);
const read = p => readFileSync(resolve(root, p), 'utf8');
const js = read('theme.js'), a = js.indexOf('const SKINS = [') + 14;
const skins = Function('return ' + js.slice(a, js.indexOf('].filter(s => !HIDDEN_SKINS', a) + 1))().filter(s => ids.includes(s.id)).sort((x, y) => ids.indexOf(x.id) - ids.indexOf(y.id));
rmSync(out, { recursive:true, force:true }); mkdirSync(out + '/skins', { recursive:true });
const files = new Set(['theme.css', 'site.css', 'games.css', 'icons.js']);
for (const s of skins) {
  if (existsSync(resolve(root, 'images/th/card-' + s.id + '.webp'))) files.add('images/th/card-' + s.id + '.webp');
  files.add('skins/' + s.css + '.css'); if (s.js) files.add('skins/' + s.js + '.js');
  for (const m of read('skins/' + s.css + '.css').matchAll(/url\((\.\.\/images\/[^)]+|fonts\/[^)]+)\)/g)) files.add(m[1].startsWith('../') ? m[1].slice(3) : 'skins/' + m[1]);
}
for (const s of skins) for (const d of ['images/' + s.css, 'skins/' + s.css + '-map.js', 'skins/' + s.css + '-far.js']) if (existsSync(resolve(root, d))) d.endsWith('.js') ? files.add(d) : readdirSync(resolve(root, d)).forEach(f => files.add(d + '/' + f));      /* and what its script asks for */
for (const s of skins) if (s.js) for (const m of read('skins/' + s.js + '.js').matchAll(/\bf:'([a-z-]+)'/g)) if (existsSync(resolve(root, 'skins/fonts/sign-' + m[1] + '.woff2'))) files.add('skins/fonts/sign-' + m[1] + '.woff2');      // Liminal's door signs
for (const f of files) cpSync(resolve(root, f), resolve(out, f), { recursive:true });
writeFileSync(out + '/index.html', read('tools/lab/theme-lab.html')
  .replace('<!--page-css--><style id="pagecss"></style>', '<link rel="stylesheet" id="pagecss" href="page.css">')
  .replace('/*skins*/null/*end*/', () => JSON.stringify(skins)));
cpSync(resolve(root, 'tools/lab/theme-lab-pages.js'), out + '/theme-lab-pages.js');
writeFileSync(out + '/page.css', read('index.html').match(/<style[^>]*>([\s\S]*?)<\/style>/)[1]);
console.log(['index.html', 'page.css', 'theme-lab-pages.js', ...files].join('\n'));

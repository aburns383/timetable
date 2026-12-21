/*
 * Makes the game code hard to read on the live site: names shortened, text hidden, comments gone.
 * Used by build.mjs. The files in the repo stay as they are.
 */
import { parse } from "acorn";
import JsObf from "javascript-obfuscator";

export const GAMES = ["games.js", "mp.js", "rooms.js", "chess.js", "jim.js", "tas.js", "hkmahjong.html"];

// words nobody should find by searching the live file
const HIDE = /(['"])(isTrusted|webdriver|ticket|ac|wd)\1/g;
const hex = w => [...w].map(c => "\\x" + c.charCodeAt(0).toString(16)).join("");

const INLINE = /(<script>)([\s\S]*?)(<\/script>)/g;
const words = s => new Set(s.match(/[A-Za-z_$][\w$]*/g) || []);

const bound = p => !p ? [] : p.type === "Identifier" ? [p.name] : p.type === "ObjectPattern" ? p.properties.flatMap(x => bound(x.value || x.argument))
  : p.type === "ArrayPattern" ? p.elements.flatMap(bound) : bound(p.left || p.argument);

// top-level names that another file uses, or that the code looks up by name, have to stay
function keep(code, others) {
  const tree = parse(code, { ecmaVersion: "latest", sourceType: "module", allowReturnOutsideFunction: true });
  const top = tree.body.flatMap(n => n.type === "VariableDeclaration" ? n.declarations.flatMap(d => bound(d.id)) : bound(n.id));
  const text = code.match(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\b(?:window|self|globalThis)\.[\w$]+|\bon\w+="[^"]*"/g) || [];
  const own = words(text.join(" ")), stay = top.filter(n => others.has(n) || own.has(n));
  return stay.length ? ["^(?:" + stay.map(n => n.replace(/\$/g, "\\$")).join("|") + ")$"] : [];
}

function scramble(code, prefix, others) {
  const out = JsObf.obfuscate(code, {
    compact: true, simplify: true, target: "browser", seed: 7,
    identifierNamesGenerator: "mangled", identifiersPrefix: prefix, renameGlobals: true, reservedNames: keep(code, others),
    stringArray: true, stringArrayEncoding: [], stringArrayThreshold: 1, stringArrayCallsTransform: false      // encoding them made Tetris 5 times slower
  }).getObfuscatedCode();
  const safe = out.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--").replace(HIDE, (_, q, w) => q + hex(w) + q);
  parse(safe, { ecmaVersion: "latest", sourceType: "module" });       // stops the build if it came out broken
  return safe;
}

// files: { name: text } for every page and script on the site. Gives back the scrambled ones.
export function scrambleGames(files) {
  const seen = {}, done = {};
  for (const f in files) seen[f] = words(files[f]);
  const rest = f => { const s = new Set(); for (const o in seen) if (o !== f) for (const w of seen[o]) s.add(w); return s; };
  GAMES.forEach((f, i) => {
    if (!files[f]) throw new Error("no such game file: " + f);
    if (f.endsWith(".js")) { done[f] = scramble(files[f], "g" + i, rest(f)); return; }
    let n = 0;
    done[f] = files[f].replace(INLINE, (all, a, code, b, at) => {
      const page = files[f].slice(0, at) + files[f].slice(at + all.length);
      return a + scramble(code, "g" + i + "s" + n++, new Set([...rest(f), ...words(page)])) + b;
    });
  });
  return done;
}

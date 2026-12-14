/*
 * The accounts on a Networking card: Discord, Instagram, LinkedIn, Spotify, Steam and a phone number, and nothing else (the
 * owner, 14 December 2026: people could put any link they wanted). Discord is a username, since it has no page for one; the
 * others have to be the whole link to a profile on that site, so a made-up name can't just be typed in. Only the username is
 * kept, and the pages make the link from it (accounts.js), so an address can't be slipped in.
 * Nobody signs in to these, so the site can't tell whether an account exists or is really theirs.
 *
 *   readAccounts(sent)  → { discord:"sam", steam:"id/sam", … }, or throws with .status and what's wrong in words
 *   fromLinks(links)    what can be made of the links a card had before
 */
const bad = message => Object.assign(new Error(message), { status: 400 });
/* the address they pasted, if it's one of this site's: its path's parts. undefined: not an address at all; null: somebody else's */
function parts(s, hosts) {
  if (!/^https?:\/\//i.test(s) && !/^[\w.-]+\.[a-z]{2,}\//i.test(s)) return undefined;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
    return hosts.test(u.hostname) && !u.username && !u.port ? u.pathname.split("/").filter(Boolean).map(decodeURIComponent) : null;
  } catch { return null; }
}
const READ = {
  /* a username, not a server's invite or the address of some site */
  discord(s) {
    const n = s.replace(/^@/, "").toLowerCase();
    if (!/^[a-z0-9_.]{2,32}$/.test(n) || n.includes("..") || /^www\.|\.(com|net|org|edu|gov|io|gg|xyz|app|site|online|shop|store|link|info|biz|ly|co|au|uk)$/.test(n)) throw bad("Type your Discord username, like sam.example. It's under your name in Discord.");
    return n;
  },
  /* a profile, not a post, a reel or one of Instagram's own pages */
  instagram(s) {
    const p = parts(s, /^((www|m)\.)?instagram\.com$/i), n = p && p.length === 1 ? p[0].replace(/^@/, "").toLowerCase() : "";
    if (!/^[a-z0-9_.]{1,30}$/.test(n) || /^\.|\.$|\.\./.test(n) || /^(p|tv|reels?|explore|stories|accounts|direct|about|legal|web|developer)$/.test(n)) throw bad("Paste the link to your Instagram profile, like instagram.com/sam.example.");
    return n;
  },
  linkedin(s) {
    const p = parts(s, /^([a-z]{2,3}\.)?linkedin\.com$/i), n = p && /^in$/i.test(p[0]) ? p[1] : "";
    if (!/^[\p{L}\p{N}-]{3,100}$/u.test(n || "")) throw bad("Paste the link to your own LinkedIn profile, the one with linkedin.com/in/ in it.");
    return n;
  },
  spotify(s) {
    const uri = s.match(/^spotify:user:([^:]+)$/i), p = uri ? ["user", uri[1]] : parts(s, /^open\.spotify\.com$/i), at = p ? (/^intl-/i.test(p[0] || "") ? 1 : 0) : 0;
    const n = p && p[at] === "user" ? p[at + 1] : "";
    if (!/^[A-Za-z0-9._-]{1,64}$/.test(n || "") || /^\.+$/.test(n)) throw bad("Paste the link to your Spotify profile: on your profile, press the three dots, then Share.");
    return n;
  },
  steam(s) {
    const p = parts(s, /^(www\.)?steamcommunity\.com$/i), kind = p && String(p[0] || "").toLowerCase(), n = p ? p[1] : "";
    const number = /^7656119\d{10}$/.test(n || "");
    if (number && kind === "profiles") return "profiles/" + n;
    if (kind === "id" && /^[A-Za-z0-9_-]{2,32}$/.test(n || "")) return "id/" + n;
    throw bad("Paste the link to your Steam profile, the one with steamcommunity.com in it.");
  },
  /* kept as +61412345678 */
  phone(s) {
    const d = s.replace(/[\s().-]/g, ""), n = /^0[2-478]\d{8}$/.test(d) ? "+61" + d.slice(1) : /^\+610[2-478]\d{8}$/.test(d) ? "+61" + d.slice(4) : d;
    if (!/^\+[1-9]\d{7,14}$/.test(n) || (n.startsWith("+61") && !/^\+61[2-478]\d{8}$/.test(n))) throw bad("Check your phone number. It should look like 0412 345 678.");
    return n;
  }
};
export const ACCOUNTS = Object.keys(READ);
export function readAccounts(sent) {
  const out = {};
  for (const k of ACCOUNTS) {
    const s = sent && typeof sent[k] === "string" ? sent[k].trim().slice(0, 300) : "";
    if (s) out[k] = READ[k](s);
  }
  return out;
}
export function fromLinks(links) {
  const out = {};
  for (const l of Array.isArray(links) ? links : []) for (const k of ["instagram", "linkedin", "spotify", "steam"])
    if (!out[k] && /^https:\/\//i.test((l && l.url) || "")) { try { out[k] = READ[k](String(l.url)); } catch {} }
  return out;
}

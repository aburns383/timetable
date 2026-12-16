/*
 * Profile pictures, kept by the site itself (the owner, 14 December 2026). They were links to other websites, which
 * told whoever ran those the address of everyone who looked at a card.
 *
 * The browser squares the picture up, shrinks it and compresses it to LIMIT before it's sent (pfp.js), which also drops
 * what a phone writes into a photo (where it was taken). What arrives is checked here: a JPEG or WebP, small in bytes
 * and in size. One a person, in a table of its own (SETUP.md, "Profile pictures").
 *
 * An <img> can't send a sign-in, so a picture's address carries a signature instead: only someone signed in is given
 * one (with the cards, prefs.js), nobody can work one out, and it stops working after three to six months. A new
 * picture has a new id, so an address always means the same picture and browsers can keep it.
 *
 *   picUrl(id)                the address, on this site
 *   servePic(req, res, token) answers it
 *   savePic(email, data)      → { id, bytes }, or throws with .status
 *   dropPic(email)
 *   avatars() / avatarOf(dir, email, withBadge)   who has a picture and who has chosen a colour, for the forum, the boards and
 *                             lobbies (the owner, 15 December 2026): { k, p?, c? } to put on a row. Read-only, kept two minutes.
 */
import { createHmac, randomBytes } from "node:crypto";
import { db } from "./_supabase.js";
import { keyFor } from "./_session.js";
import { safeEqual } from "./_limit.js";
import { badgeLive } from "./_release.js";

const TABLE = "profile_picture", LIMIT = 64 * 1024, SIDE = 1024, PERIOD = 90;      // (pfp.js aims for 40 KB and 384 across)
const fail = (status, message) => Object.assign(new Error(message), { status });
const missing = e => /does not exist|relation|schema cache|could not find|permission denied/i.test(String(e && e.message));
const day = () => Math.floor(Date.now() / 864e5);

const sign = (id, until) => createHmac("sha256", keyFor("picture")).update(id + "|" + until).digest("base64url").slice(0, 24);
export function picUrl(id) {
  const until = (Math.floor(day() / PERIOD) + 2) * PERIOD;                     // the same address for 90 days at a time
  return "/api/prefs?pic=" + id + "." + until.toString(36) + "." + sign(id, until);
}

/* what it is, from its first bytes: { type, w, h }, or null for anything but a JPEG or a WebP */
export function sniff(b) {
  if (b.length > 30 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
    const kind = b.toString("latin1", 12, 16), type = "image/webp";
    if (kind === "VP8 ") return { type, w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (kind === "VP8L") { const n = b.readUInt32LE(21); return { type, w: (n & 0x3fff) + 1, h: ((n >>> 14) & 0x3fff) + 1 }; }
    if (kind === "VP8X") return { type, w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
    return null;
  }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    for (let i = 2; i + 9 < b.length && b[i] === 0xff;) {
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: "image/jpeg", h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

export async function savePic(email, data) {
  const s = String(data || "").replace(/^data:[^,]{0,60},/, "");
  if (!s || s.length > LIMIT * 1.4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) throw fail(s.length > LIMIT * 1.4 ? 413 : 400, "That picture couldn't be read. Try another one.");
  const b = Buffer.from(s, "base64"), is = sniff(b);
  if (!is || !is.w || !is.h) throw fail(415, "That picture couldn't be read. Try another one.");
  if (b.length > LIMIT || is.w > SIDE || is.h > SIDE) throw fail(413, "That picture is too big.");
  const id = randomBytes(12).toString("base64url");
  const { error } = await db.from(TABLE).upsert({ email, id, type: is.type, data: b.toString("base64"), bytes: b.length, updated_at: new Date().toISOString() }, { onConflict: "email" });
  if (error) {
    console.error("picture save:", error.message);
    throw missing(error) ? fail(503, "Pictures aren't set up on the server yet.") : fail(502, "Couldn't save your picture. Try again in a minute.");
  }
  return { id, bytes: b.length };
}
export async function dropPic(email) {
  const { error } = await db.from(TABLE).delete().eq("email", email);
  return error && !missing(error) ? error : null;
}

const kept = new Map();                  // id → { type, body }: the last couple of hundred looked at
export async function servePic(req, res, token) {
  const m = String(token).match(/^([\w-]{16})\.([0-9a-z]{1,6})\.([\w-]{24})$/), until = m ? parseInt(m[2], 36) : 0;
  if (!m || until < day() || !safeEqual(m[3], sign(m[1], until))) return res.status(404).json({ error: "Not found." });
  let pic = kept.get(m[1]);
  if (!pic) {
    const { data, error } = await db.from(TABLE).select("type, data").eq("id", m[1]).maybeSingle();
    if (error || !data) { if (error) console.error("picture read:", error.message); return res.status(error ? 502 : 404).json({ error: "Not found." }); }
    pic = { type: data.type === "image/webp" ? "image/webp" : "image/jpeg", body: Buffer.from(data.data, "base64") };
    if (kept.size >= 200) kept.delete(kept.keys().next().value);
    kept.set(m[1], pic);
  }
  res.setHeader("Content-Type", pic.type);
  res.setHeader("Cache-Control", "private, max-age=2592000, immutable");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  return res.status(200).send(pic.body);
}

/* ── pictures beside names (the forum, the boards, lobbies) ──
   One directory for the whole site, kept two minutes: who has a picture, whose card is set to stay off the list (their picture is
   left out everywhere, and only theirs: the made one is drawn from the name that's already shown), and the colour somebody chose for
   their made picture. Only the picture's id and the colour are read, never its bytes. If any part can't be read, nobody's
   picture is sent (the made ones still are: they come from the name). Reads only. */
const CARDS = "networking_card", OLDCARD = "card:", BADGE_STYLES = ["plain", "aero", "glass", "sydney", "coquette", "xp"];
async function pages(query) {
  const data = [];
  for (let from = 0; from < 10000; from += 1000) {
    const r = await query().order("email").range(from, from + 999);
    if (r.error) return { error: r.error, data };
    data.push(...(r.data || []));
    if (!r.data || r.data.length < 1000) break;
  }
  return { error: null, data };
}
let dir = null, dirAt = 0, dirNow = null;
async function readDir() {
  const none = { pic: new Map(), hide: new Set(), colour: new Map(), badge: new Map() };
  try {
    let [pics, cards] = await Promise.all([
      pages(() => db.from(TABLE).select("email, id")),
      pages(() => db.from(CARDS).select("email, unlisted:data->>unlisted, colour:data->>colour, badges:data->>badges, bstyle:data->>badgeStyle, at:data->>earnedAt"))
    ]);
    if (cards.error && missing(cards.error)) {                                  // (cards are in prefs until the table's been made)
      cards = await pages(() => db.from("prefs").select("email, unlisted:data->>unlisted, colour:data->>colour, badges:data->>badges, bstyle:data->>badgeStyle, at:data->>earnedAt").like("email", OLDCARD + "%"));
      cards.data = (cards.data || []).map(r => ({ ...r, email: String(r.email).slice(OLDCARD.length) }));
    }
    if (pics.error) return missing(pics.error) ? none : (console.error("avatars:", pics.error.message), none);
    if (cards.error) return (console.error("avatars:", cards.error.message), { ...none, colour: new Map() });
    const hide = new Set(), colour = new Map(), badge = new Map();
    for (const r of cards.data) {
      const e = String(r.email || "").toLowerCase();
      if (r.unlisted === "true" || r.unlisted === true) hide.add(e);
      if (/^#[0-9a-f]{6}$/i.test(String(r.colour || ""))) colour.set(e, String(r.colour).toUpperCase());
      /* the 2026 badge, only when they are showing it (a card save keeps badges to what they have earned, prefs.js) */
      if (/2026/.test(JSON.stringify(r.badges || "")) && badgeLive(r.at)) badge.set(e, BADGE_STYLES.includes(r.bstyle) ? r.bstyle : "plain");
    }
    return { pic: new Map(pics.data.map(r => [String(r.email).toLowerCase(), r.id])), hide, colour, badge };
  } catch (e) { console.error("avatars:", e.message); return none; }
}
export async function avatars() {
  if (dir && Date.now() - dirAt < 120e3) return dir;
  if (!dirNow) dirNow = readDir().then(d => { dir = d; dirAt = Date.now(); return d; }).finally(() => { dirNow = null; });
  return dirNow;
}
/* what goes on a row beside a name: k seeds the made picture (the part before the @, which the forum already sends as a tagging handle),
   p is the uploaded one's address, c the colour they chose */
export function avatarOf(d, email, withBadge) {
  const e = String(email || "").toLowerCase(), k = e.split("@")[0];
  if (!k || !d) return {};
  const id = d.pic.get(e), c = d.colour.get(e), b = withBadge && d.badge && !d.hide.has(e) ? d.badge.get(e) : null;
  return { k, ...(id && !d.hide.has(e) ? { p: picUrl(id) } : {}), ...(c ? { c } : {}), ...(b ? { b } : {}) };
}

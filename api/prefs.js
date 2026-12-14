/*
 * GET  /api/prefs   → { data: {tt.*: value, …}, updated_at }
 * PUT  /api/prefs   body {tt.*: value, …}  → { ok: true, updated_at }
 *
 * Revision progress rides the same route (one function fewer on Vercel's
 * limit) but its own table, one row per subject:
 *   GET  /api/prefs?rev=chem   → { subject, data, updated_at }
 *   GET  /api/prefs?rev=*      → { subjects: { chem: {...}, … } }
 *   PUT  /api/prefs?rev=chem   body { "<question sig>": [...], … }
 * It is kept out of the settings blob on purpose: one entry per question is
 * ~86 KB for the Year 11 subjects alone, and the 100 KB guard below would
 * then reject the whole payload, stopping every other setting from syncing.
 *
 * Networking cards (the new site's Networking page, andre/networking.html) ride here too:
 *   GET    /api/prefs?card   → { me, grad, cards: [{ email, name, grad, birthday, pfp, about, links, colour, bare, updated_at }, …] }
 *   PUT    /api/prefs?card   body { grad, birthday, pfp, about, links, colour }  → { ok, card }
 * grad is the graduating year (2027, shown as G27): it never changes, unlike Year 11.
 * Everyone who uses the site is listed; someone who hasn't made a card yet comes
 * as { email, name, grad, bare:true }.
 *   DELETE /api/prefs?card   → { ok }   (your own card)
 * Cards have a table of their own, networking_card (the owner, 14 December 2026: as rows
 * of prefs keyed "card:<email>" they looked like users). Until it's been made (SETUP.md,
 * "Networking cards") they are read and kept in prefs the old way, so nothing is lost
 * between the two; the theme counts in leaderboard.js leave those rows out. Only people
 * signed in can read the cards, and only your own can be written. The name and
 * email come from your sign-in, never from the request. The calendar shows the
 * birthdays from them.
 *
 * Per-user settings, keyed by the caller's verified school email. The browser
 * mirrors its `tt.*` localStorage bag here so settings follow the person
 * rather than the device. Nothing here re-implements login: whoami() proves
 * identity from the school credentials already sent for the timetable.
 *
 * Table (Supabase → SQL editor):
 *   create table prefs (
 *     email      text primary key,
 *     data       jsonb not null default '{}',
 *     updated_at timestamptz not null default now()
 *   );
 */

import { displayNames, withName, rosterList } from "./_names.js";
import { schoolYear } from "./_session.js";
import { db, whoami } from "./_supabase.js";

const ORIGINS = String(process.env.ALLOWED_ORIGIN || "")
  .split(",").map(s => s.trim().toLowerCase()).filter(Boolean);

/* Never store these even if the client sends them: the password, the bulky
   device-local timetable cache, and per-device sync bookkeeping. */
const NEVER_STORE = new Set(["tt.creds", "tt.cache", "tt.syncedat", "tt.compass"]);      // (a calendar link has its own, encrypted: _links.js)

const MAX_BYTES = 100_000;   // guard against a runaway client bloating the row
/* revision progress is one entry per question, so it needs far more room than
   the settings blob; still bounded so a bug can't fill the table */
const MAX_REV_BYTES = 400_000;
const SUBJECT_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/i;

/* ── networking cards ── */
const CARD = "card:";                  // the old place: rows of prefs under "card:<email>"
const CARDS = "networking_card";
const missing = e => /does not exist|relation|schema cache|could not find/i.test(String(e && e.message));
async function readCards() {
  const now = await db.from(CARDS).select("email, data, updated_at").limit(5000);
  if (!now.error || !missing(now.error)) return now;
  const old = await db.from("prefs").select("email, data, updated_at").like("email", CARD + "%").limit(5000);
  return { error: old.error, data: (old.data || []).map(r => ({ ...r, email: r.email.slice(CARD.length) })) };
}
async function writeCard(email, data, updated_at) {
  const { error } = await db.from(CARDS).upsert({ email, data, updated_at });
  if (!error || !missing(error)) return error;
  return (await db.from("prefs").upsert({ email: CARD + email, data, updated_at })).error;
}
async function dropCard(email) {
  const { error } = await db.from(CARDS).delete().eq("email", email);
  if (error && !missing(error)) return error;
  return (await db.from("prefs").delete().eq("email", CARD + email)).error;       // and the old copy, so moving the rest can't bring it back
}
const titleCase = s => String(s).split(/[-\s]+/).filter(Boolean).map(p => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(" ");
function nameOf(email) {
  const parts = String(email).split("@")[0].split(".");
  return parts.length < 2 ? titleCase(parts[0]) : titleCase(parts[0]) + " " + titleCase(parts[1].replace(/\d+$/, ""));
}
const httpsUrl = (v, max) => typeof v === "string" && v.length <= max && /^https:\/\/[^\s"'<>]+$/i.test(v.trim()) ? v.trim() : "";
const text = (v, max) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max) : "";
/* the graduating year of someone in Year 7–12 now */
const gradOf = y => /^(7|8|9|10|11|12)$/.test(String(y ?? "")) ? schoolYear() + 12 - Number(y) : null;
/* what's kept from what was sent: anything else is dropped, and an empty field is just left out */
function cleanCard(b, me) {
  const out = { name: nameOf(me.email), email: me.email };
  const sy = schoolYear(), g = Number(b.grad) || gradOf(me.year);
  if (Number.isInteger(g) && g >= sy - 1 && g <= sy + 6) out.grad = g;
  const bd = String(b.birthday || "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(bd)) {
    const d = new Date(bd + "T00:00:00Z"), y = +bd.slice(0, 4), now = new Date().getUTCFullYear();
    if (!isNaN(d) && d.toISOString().slice(0, 10) === bd && y >= now - 30 && y <= now - 8) out.birthday = bd;
  }
  const pfp = httpsUrl(b.pfp, 500); if (pfp) out.pfp = pfp;
  const about = text(b.about, 280); if (about) out.about = about;
  const links = (Array.isArray(b.links) ? b.links : []).slice(0, 6)
    .map(l => ({ label: text(l && l.label, 40), url: httpsUrl(l && l.url, 300) })).filter(l => l.url);
  if (links.length) out.links = links;
  if (typeof b.colour === "string" && /^#[0-9a-f]{6}$/i.test(b.colour)) out.colour = b.colour.toUpperCase();   /* one of the swatches, or any hex */
  return out;
}
async function cards(req, res, me) {
  if (req.method === "GET") {
    /* everyone who uses the site has a card: their own if they made one, else a bare one
       (name, email, year). "Uses the site" = has synced settings (a prefs row) or an onboarding row. */
    const [cardsQ, prefsQ, onbQ, names, roster] = await Promise.all([
      readCards(),
      db.from("prefs").select("email").not("email", "like", CARD + "%").limit(5000),
      db.from("onboarding").select("email").limit(5000),
      displayNames().catch(() => new Map()),
      rosterList().catch(() => [])
    ]);
    if (cardsQ.error) { console.error("cards GET:", cardsQ.error.message); return res.status(502).json({ error: "Couldn't read the cards." }); }
    const years = new Map((roster || []).map(r => [String(r.email).toLowerCase(), r.year]));
    const out = new Map();
    for (const r of cardsQ.data || []) {
      const email = String(r.email).toLowerCase();
      out.set(email, { ...(r.data || {}), email, updated_at: r.updated_at });
    }
    for (const r of [...(prefsQ.data || []), ...(onbQ.data || [])]) {
      const email = String(r.email || "").toLowerCase();
      if (email.includes("@") && !out.has(email)) out.set(email, { email, bare: true });
    }
    if (!out.has(me.email.toLowerCase())) out.set(me.email.toLowerCase(), { email: me.email.toLowerCase(), bare: true });
    const list = [...out.values()].map(c => {
      const { year, ...rest } = c, grad = c.grad || gradOf(year) || gradOf(years.get(c.email));
      return { ...rest, name: withName(names, c.email, nameOf(c.email)), ...(grad ? { grad } : {}) };
    }).sort((a, b) => String(a.name).localeCompare(String(b.name)));
    res.setHeader("Cache-Control", "private, no-store");
    return res.status(200).json({ me: me.email, grad: gradOf(me.year), cards: list });
  }
  if (req.method === "PUT") {
    let body = req.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
    if (!body || typeof body !== "object" || Array.isArray(body)) return res.status(400).json({ error: "Expected a card." });
    const card = cleanCard(body, me), updated_at = new Date().toISOString();
    const error = await writeCard(me.email, card, updated_at);
    if (error) { console.error("cards PUT:", error.message); return res.status(502).json({ error: "Couldn't save your card." }); }
    return res.status(200).json({ ok: true, card: { ...card, updated_at } });
  }
  if (req.method === "DELETE") {
    const error = await dropCard(me.email);
    if (error) { console.error("cards DELETE:", error.message); return res.status(502).json({ error: "Couldn't delete your card." }); }
    return res.status(200).json({ ok: true });
  }
  return res.status(405).json({ error: "Method not allowed" });
}

/* the revision_progress table may not exist yet (see SETUP.md). Treat that as
   "nothing saved" rather than an error, so the site works until it is created. */
async function revRead(email, subject) {
  let q = db.from("revision_progress").select("subject, data, updated_at").eq("email", email);
  if (subject !== "*") q = q.eq("subject", subject);
  const { data, error } = await q.limit(40);
  if (error) { console.warn("revision progress unavailable:", error.message); return null; }
  return data || [];
}

export default async function handler(req, res) {
  /* CORS — mirrors timetable.js. Harmless (and unused) when the page and the
     API share an origin on Vercel, but keeps it working if the page is ever
     served from a different origin. */
  const origin = String(req.headers.origin || "").toLowerCase();
  res.setHeader("Vary", "Origin");
  if (ORIGINS.length) {
    res.setHeader("Access-Control-Allow-Origin",
      ORIGINS.includes(origin) ? origin : ORIGINS[0]);
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers",
                "Content-Type, X-School-Email, X-School-Password");
  res.setHeader("Cache-Control", "private, no-store");

  if (req.method === "OPTIONS") return res.status(204).end();

  if (!db) {
    return res.status(503).json({ error: "Settings sync is not configured on the server." });
  }

  const me = await whoami(req);
  if (!me) return res.status(401).json({ error: "Sign in with your school account to sync settings." });

  if (req.query.card !== undefined) return cards(req, res, me);

  const rev = typeof req.query.rev === "string" ? req.query.rev : null;

  if (rev !== null) {
    if (rev !== "*" && !SUBJECT_RE.test(rev))
      return res.status(400).json({ error: "Unknown subject." });

    if (req.method === "GET") {
      const rows = await revRead(me.email, rev);
      if (rows === null) return res.status(200).json(rev === "*" ? { subjects: {} } : { subject: rev, data: null, updated_at: null, unavailable: true });
      if (rev === "*") {
        const subjects = {};
        rows.forEach(r => { subjects[r.subject] = r.data || {}; });
        return res.status(200).json({ subjects });
      }
      const row = rows[0];
      return res.status(200).json({ subject: rev, data: row ? row.data : null, updated_at: row ? row.updated_at : null });
    }

    if (req.method === "PUT") {
      if (rev === "*") return res.status(400).json({ error: "Save one subject at a time." });
      let body = req.body;
      if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
      if (!body || typeof body !== "object" || Array.isArray(body))
        return res.status(400).json({ error: "Expected a progress object." });
      if (JSON.stringify(body).length > MAX_REV_BYTES)
        return res.status(413).json({ error: "That subject's progress is too large." });

      const updated_at = new Date().toISOString();
      const { error } = await db.from("revision_progress")
        .upsert({ email: me.email, subject: rev, data: body, updated_at });
      if (error) {
        console.error("revision progress PUT:", error.message);
        return res.status(502).json({ error: "Couldn't save your revision progress. Has the revision_progress table been created?" });
      }
      return res.status(200).json({ ok: true, updated_at });
    }

    return res.status(405).json({ error: "Method not allowed" });
  }

  if (req.method === "GET") {
    const { data, error } = await db.from("prefs")
      .select("data, updated_at").eq("email", me.email).maybeSingle();
    if (error) {
      console.error("prefs GET:", error.message);
      return res.status(502).json({ error: "Could not read your settings." });
    }
    return res.status(200).json(data || { data: {}, updated_at: null });
  }

  if (req.method === "PUT") {
    let body = req.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ error: "Expected a settings object." });
    }

    const clean = {};
    for (const k of Object.keys(body)) {
      if (k.startsWith("tt.") && !NEVER_STORE.has(k)) clean[k] = body[k];
    }
    if (JSON.stringify(clean).length > MAX_BYTES) {
      return res.status(413).json({ error: "Settings payload is too large." });
    }

    const updated_at = new Date().toISOString();
    const { error } = await db.from("prefs")
      .upsert({ email: me.email, data: clean, updated_at });
    if (error) {
      console.error("prefs PUT:", error.message);
      return res.status(502).json({ error: "Could not save your settings." });
    }
    return res.status(200).json({ ok: true, updated_at });
  }

  return res.status(405).json({ error: "Method not allowed" });
}

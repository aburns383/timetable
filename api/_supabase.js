/*
 * Shared server-side Supabase helper. Files in /api whose name starts with an
 * underscore are NOT turned into routes by Vercel, so this is a private module.
 *
 * Two things live here:
 *   db         a Supabase client built with the SERVICE ROLE key. It bypasses
 *              row-level security, so it must never be imported into anything
 *              that ships to the browser. Only /api/* code may touch it.
 *   whoami()   proves who the caller is: the school's own system checks the
 *              password and its JWT names the address (on again since 15 December
 *              2026; SCHOOL_INTRANET=off, timetable.js, switches it off), or it is
 *              the sign-in earned by a code sent to the school address
 *              (_session.js, how it was done 12 to 15 December), carried in the
 *              header the password is in.
 *
 * Environment variables (Vercel → Settings → Environment Variables):
 *   SUPABASE_URL                 https://<project-ref>.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY    the service_role secret (NOT the anon key)
 * Both come from Supabase → Project Settings → API.
 */

import { createClient } from "@supabase/supabase-js";
import { getToken, decodeJwtPayload, normaliseEmail, clientIp } from "./timetable.js";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

/* Null when the env vars aren't set yet, so routes can return a clean
   "not configured" instead of throwing at import time. */
export const db = (SUPABASE_URL && SERVICE_KEY)
  ? createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

/* Who gets the moderator page and owner powers (server-side, never trust the
   client): these logins, plus OWNER_EMAIL in the environment if it's set. */
const ADMINS = new Set([
  "andre.kwok2@education.nsw.gov.au",
"joshua.dunn41@education.nsw.gov.au",
  "alex.burns6@education.nsw.gov.au",

  String(process.env.OWNER_EMAIL || "").trim().toLowerCase()
].filter(Boolean));
export const isAdmin = email => ADMINS.has(String(email).toLowerCase());
/* staff, by their school groups or their address (the same test as forum.js's) */
export const isStaff = me => (me.groups || []).some(g => /^(teacher|staff|executive|admin)/i.test(String(g))) || /@det\.nsw\.edu\.au$/i.test(String(me.email || ""));
export const REVIEWER = "alex.burns6@education.nsw.gov.au";
export const isReviewer = email => String(email).toLowerCase() === REVIEWER;

/*
 * Returns { email, year, groups } for a verified caller, or null when the
 * credentials are missing or the school rejects them.
 *   email   the address from the JWT (lowercased) — the primary key everywhere
 *   year    e.g. "11", parsed from a group like "yr11"; null for staff/unknown
 *   groups  the raw group list from the token
 */
export async function whoami(req) {
  const rawEmail = req.headers["x-school-email"];
  const password = req.headers["x-school-password"];
  if (!rawEmail || !password) return null;

  const apiBase = (process.env.SCHOOL_API_BASE || "").replace(/\/+$/, "");

  const domain = (process.env.EMAIL_DOMAIN ||
                  (process.env.SCHOOL_EMAIL || "").split("@")[1] || "education.nsw.gov.au").toLowerCase();
  const emailAddress = normaliseEmail(rawEmail, domain);
  if (!emailAddress) return null;

  try {
    /* the token is only reused for the same password, and wrong ones are counted (timetable.js) */
    const auth = await getToken(apiBase, emailAddress, String(password), clientIp(req));
    /* signed in with a code: the address is the one the code went to, the year the school's when it was earned */
    /* (the request rides along, out of sight (not listed, not copied, never sent anywhere), so a route can read this person's own things with
       their own login: fetchAsMe in timetable.js) */
    const withReq = o => Object.defineProperty(o, "req", { value: req, enumerable: false });
    if (auth.session) return withReq({ email: auth.email, year: auth.year ? String(auth.year) : null, groups: auth.year ? ["student", "yr" + auth.year] : [],
                                classes: auth.classes || null });       // [[code, course], …] once they've linked Compass
    const claims = decodeJwtPayload(auth.token) || {};
    const verified = String(claims.emailAddress || emailAddress).toLowerCase();
    const groups = Array.isArray(claims.groups) ? claims.groups : [];
    let year = null;
    for (const g of groups) {
      const m = String(g).match(/^yr\.?\s*(\d{1,2})$/i);
      if (m) { year = m[1]; break; }
    }
    return withReq({ email: verified, year, groups });
  } catch {
    return null;   // bad credentials / too many tries / unreachable → not authenticated
  }
}

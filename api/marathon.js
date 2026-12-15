// GET /api/marathon[?only=token]  -> per-student profile scores for the 3D "student marathon" page (public/marathon.html)
// Auth: header x-admin-key: <ADMIN_KEY>  (admin dashboard; the reply also carries the share token)
//    or header x-marathon-key: <token>   (the secret share link /marathon.html#k=<token>)
// The token is derived from ADMIN_KEY, so no extra setting is needed. To cut off old links, set
// MARATHON_SALT to any new value (or change ADMIN_KEY).
//
// Every score is 0-100: 70% how well + 30% how regularly (full at 7 active days; Drive: 8 lessons).
//   ai  (Brain Gym)    per game, the student's average % as a percentile among players of that game in the same
//                      batches; AI-use games count double.
//   mi  (Drive School) Day 0 mindset + stick-with-it scales (reverse items flipped) + first-try lesson accuracy.
//   en  (English Adda) level check levels (1-8) + accuracy in English games; regularity = active days.
//   te  (tech)         average TopIn % in Backend Development and Algorithms, from table tech_scores
//                      (loaded from Metabase by scripts/tech-scores.mjs; no regularity part).
import { createHmac } from 'node:crypto';
import { db, sameSecret, limited, ipOf, dbReady } from './_lib/db.js';

const BATCHES = ['CDU BATCH -1'];
const AI = new Set(['trust-or-check', 'source-check', 'taste-test', 'you-or-ai', 'code-review', 'hint-ladder', 'right-tool']);
const NAMES = { 'word-spread': 'Word Spread', 'beat-the-7': 'Beat the 7', 'missing-link': 'Missing Link', 'link-grid': 'Link Grid', 'wiki-hop': 'Wiki Hop',
  'recall-rebuild': 'Recall Rebuild', 'back-track': 'Back Track', 'symbol-sprint': 'Symbol Sprint', 'fallacy-hunt': 'Fallacy Hunt', 'argue-back': 'Argue Back',
  'trust-or-check': 'Trust or Check', 'source-check': 'Source Check', 'taste-test': 'Taste Test', 'rule-switch': 'Rule Switch', 'robot-path': 'Robot Path',
  'color-clash': 'Color Clash', 'seen-it': 'Seen It?', 'bug-tracker': 'Bug Tracker', 'you-or-ai': 'You or AI?', 'code-review': 'Code Review',
  'hint-ladder': 'Hint Ladder', 'right-tool': 'Right Tool' };

export const shareToken = () => process.env.ADMIN_KEY
  ? createHmac('sha256', process.env.ADMIN_KEY).update('marathon:' + (process.env.MARATHON_SALT || '1')).digest('base64url').slice(0, 32)
  : '';

let cache = null;   // { at, body }
const TTL = 5 * 60_000;

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'GET only' });
  if (limited('m:' + ipOf(req), 30)) return res.status(429).json({ ok: false, error: 'slow down' });
  const admin = sameSecret(req.headers['x-admin-key'], process.env.ADMIN_KEY);
  const tok = shareToken();
  if (!admin && !(tok && sameSecret(req.headers['x-marathon-key'], tok))) return res.status(401).json({ ok: false, error: 'wrong link' });
  res.setHeader('Cache-Control', 'no-store');
  // admin dashboard asks only for the share token (GET /api/marathon?only=token)
  if (admin && new URL(req.url || '/', 'http://x').searchParams.get('only') === 'token') return res.status(200).json({ ok: true, token: tok });
  if (!dbReady(res)) return;
  try {
    if (!cache || Date.now() - cache.at > TTL) cache = { at: Date.now(), body: await build(db()) };
    return res.status(200).json(admin ? { ...cache.body, token: tok } : cache.body);
  } catch (e) {
    console.error('marathon', e);
    return res.status(500).json({ ok: false, error: 'could not build' });
  }
}

async function build(sql) {
  const B = BATCHES;
  const [studs, plays, bgDays, scales, att, ddays, en, enr, end, tech] = await Promise.all([
    sql`SELECT id, name, roll, joined_at FROM students WHERE pilot = ANY(${B})`,
    sql`SELECT p.student_id AS sid, p.game_id AS g, COUNT(*)::int AS n, AVG(p.pct)::float AS pct
        FROM plays p JOIN students s ON s.id = p.student_id WHERE s.pilot = ANY(${B}) GROUP BY 1, 2`,
    sql`SELECT p.student_id AS sid, COUNT(DISTINCT (p.played_at AT TIME ZONE 'Asia/Kolkata')::date)::int AS d, COUNT(*)::int AS n
        FROM plays p JOIN students s ON s.id = p.student_id WHERE s.pilot = ANY(${B}) GROUP BY 1`,
    sql`SELECT e.student_id AS sid, e.data FROM drive_events e JOIN students s ON s.id = e.student_id
        WHERE s.pilot = ANY(${B}) AND e.kind = 'scale' AND e.replay = false ORDER BY e.id`,
    sql`SELECT e.student_id AS sid, COUNT(*)::int AS n, COUNT(*) FILTER (WHERE e.data->>'correct' = 'true')::int AS ok
        FROM drive_events e JOIN students s ON s.id = e.student_id
        WHERE s.pilot = ANY(${B}) AND e.kind = 'attempt' AND e.replay = false AND e.data->>'first' = 'true' GROUP BY 1`,
    sql`SELECT d.student_id AS sid, COUNT(*)::int AS n FROM drive_days d JOIN students s ON s.id = d.student_id WHERE s.pilot = ANY(${B}) GROUP BY 1`,
    sql`SELECT e.student_id AS sid, e.levels, e.placed_at FROM english_students e JOIN students s ON s.id = e.student_id WHERE s.pilot = ANY(${B})`,
    sql`SELECT r.student_id AS sid, COUNT(*)::int AS n, SUM(r.items)::int AS items, SUM(r.correct)::int AS ok
        FROM english_rounds r JOIN students s ON s.id = r.student_id WHERE s.pilot = ANY(${B}) GROUP BY 1`,
    sql`SELECT d.student_id AS sid, COUNT(*) FILTER (WHERE d.active > 0)::int AS d, SUM(d.active)::int AS secs
        FROM english_daily d JOIN students s ON s.id = d.student_id WHERE s.pilot = ANY(${B}) GROUP BY 1`,
    sql`SELECT t.student_id AS sid, t.backend, t.algo, t.updated_at FROM tech_scores t JOIN students s ON s.id = t.student_id WHERE s.pilot = ANY(${B})`
      .catch(() => [])   // table not set up yet: no tech scores
  ]);

  const by = rows => { const m = new Map(); for (const r of rows) { if (!m.has(r.sid)) m.set(r.sid, []); m.get(r.sid).push(r); } return m; };
  const one = rows => new Map(rows.map(r => [r.sid, r]));
  const clamp = x => Math.max(0, Math.min(100, Math.round(x)));
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;

  // percentile of a student's average % among everyone in these batches who played that game
  const games = {};
  for (const p of plays) (games[p.g] ||= []).push(p.pct);
  for (const g in games) games[g].sort((a, b) => a - b);
  const pctile = (g, v) => { const a = games[g]; let lo = 0, eq = 0; for (const x of a) { if (x < v) lo++; else if (x === v) eq++; } return (lo + eq / 2) / a.length * 100; };

  const P = by(plays), BD = one(bgDays), SC = by(scales), AT = one(att), DD = one(ddays), EN = one(en), ENR = one(enr), END = one(end), T = one(tech);
  const out = [];
  for (const s of studs) {
    const o = { id: String(s.roll).toUpperCase(), n: String(s.name).trim().replace(/\s+/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase()), b: 1, j: s.joined_at ? 1 : 0 };
    // AI aptitude (Brain Gym)
    const ps = P.get(s.id);
    if (ps) {
      let w = 0, q = 0;
      for (const p of ps) { const wt = AI.has(p.g) ? 2 : 1; w += wt; q += wt * pctile(p.g, p.pct); }
      const bd = BD.get(s.id);
      o.ai = clamp(0.7 * (q / w) + 0.3 * Math.min(1, bd.d / 7) * 100);
      o.bgd = bd.d; o.bgn = bd.n;
      o.bgg = [...ps].sort((a, b) => b.n - a.n).slice(0, 4).map(p => [NAMES[p.g] || p.g, p.n, Math.round(p.pct), AI.has(p.g) ? 1 : 0]);
    }
    // Mindset (Drive School)
    const sc = SC.get(s.id), at = AT.get(s.id), dd = DD.get(s.id);
    if (sc || at || dd) {
      const sub = {}, parts = [];
      for (const e of sc || []) {
        const d = e.data, pts = d.points || 5;
        if (!Array.isArray(d.raw) || !d.raw.length) continue;
        const v = d.raw.map((x, i) => (d.reverse || [])[i] ? pts + 1 - x : x);
        sub[d.scale] = (mean(v) - 1) / (pts - 1) * 100;
      }
      if (sub.mindset != null) { o.gm = clamp(sub.mindset); parts.push(sub.mindset); }
      if (sub.grit != null) { o.gr = clamp(sub.grit); parts.push(sub.grit); }
      if (at && at.n >= 2) { o.kn = clamp(at.ok / at.n * 100); parts.push(o.kn); }
      o.dvd = dd ? dd.n : 0;
      o.mi = clamp(0.7 * (parts.length ? mean(parts) : 0) + 0.3 * Math.min(1, o.dvd / 8) * 100);
    }
    // English (English Adda)
    const e = EN.get(s.id), er = ENR.get(s.id), ed = END.get(s.id);
    if ((e && e.placed_at && e.levels) || (er && er.items)) {
      const parts = [];
      if (e && e.placed_at && e.levels) { o.lv = e.levels; const v = Object.values(e.levels).map(Number).filter(Number.isFinite); if (v.length) parts.push((mean(v) - 1) / 7 * 100); }
      if (er && er.items) { o.ena = clamp(er.ok / er.items * 100); o.enr = er.n; parts.push(o.ena); }
      o.end = ed ? ed.d : 0; o.enm = ed ? Math.round(ed.secs / 60) : 0;
      o.en = clamp(0.7 * (parts.length ? mean(parts) : 0) + 0.3 * Math.min(1, o.end / 7) * 100);
    }
    // Tech (TopIn, from Metabase)
    const t = T.get(s.id);
    if (t && (t.backend != null || t.algo != null)) {
      o.be = t.backend; o.daa = t.algo;
      o.te = clamp(mean([t.backend, t.algo].filter(x => x != null)));
    }
    out.push(o);
  }
  const techAt = tech.reduce((m, t) => !m || t.updated_at > m ? t.updated_at : m, null);
  return { ok: true, batch: 'CDU Batch 1', at: new Date().toISOString(), techAt, students: out };
}

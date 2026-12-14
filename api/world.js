// POST /api/world — the 3D world's own extras, so they follow the student to any phone or laptop:
// player look (avatar), kart looks, race coins and medals, hall and park day state, park bests, tips seen, sound settings.
// (Real progress, i.e. Brain Gym rounds, English Adda rounds and Drive School lessons, is saved by their own APIs, not here.)
//   { action: "load", token }                       -> { ok, data: { key: { v, t } } }
//   { action: "save", token, items: { key: { v, t } } } -> { ok, n }   (v = the localStorage string, or null when removed)
// Each key is merged on its own: the newer t wins, so two devices never wipe each other's other keys.
// public/world/bridge.js does the loading and saving.
import { db, studentFor, limited, ipOf, dbReady } from './_lib/db.js';

const KEY_RE = /^(gc_avatar_v1|gc[vhad]3?_[a-z0-9_]{1,40}(:\d{1,10})?)$/;   // only world keys (gcv_ village, gch_ hall, gca_/gca3_ park, gcd_ track)
const MAX_VAL = 32 * 1024, MAX_ALL = 256 * 1024, MAX_KEYS = 80;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST only' });
  if (!dbReady(res)) return;
  let b = req.body || {};
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }   // sendBeacon bodies
  try {
    if (limited('w:' + ipOf(req), 120)) return res.status(429).json({ ok: false, error: 'slow down' });
    const me = await studentFor(b.token);
    if (!me) return res.status(401).json({ ok: false, error: 'not joined' });
    const sql = db();
    const rows = await sql`SELECT data FROM world_state WHERE student_id = ${me.id}`;
    const data = (rows[0] && rows[0].data) || {};
    if (b.action === 'load') return res.status(200).json({ ok: true, data });
    if (b.action !== 'save') return res.status(400).json({ ok: false, error: 'bad action' });

    const items = b.items && typeof b.items === 'object' ? b.items : {};
    const now = Date.now(); let n = 0;
    for (const [k, it] of Object.entries(items).slice(0, MAX_KEYS)) {
      if (!KEY_RE.test(k) || !it || typeof it !== 'object') continue;
      const v = it.v === null ? null : typeof it.v === 'string' && it.v.length <= MAX_VAL ? it.v : undefined;
      if (v === undefined) continue;
      const t = Math.min(Number(it.t) || 0, now + 60_000);      // a phone clock a little ahead is fine; far ahead is not
      if (data[k] && data[k].t >= t) continue;                  // the server already has something newer
      data[k] = { v, t }; n++;
    }
    if (!n) return res.status(200).json({ ok: true, n: 0 });
    for (const k of Object.keys(data)) if (data[k].v === null && now - data[k].t > 90 * 86400000) delete data[k];   // old removals
    if (JSON.stringify(data).length > MAX_ALL) return res.status(413).json({ ok: false, error: 'too big' });
    await sql`INSERT INTO world_state (student_id, data, updated_at) VALUES (${me.id}, ${JSON.stringify(data)}::jsonb, now())
              ON CONFLICT (student_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`;
    return res.status(200).json({ ok: true, n });
  } catch (e) {
    console.error('[world]', e.message);
    return res.status(500).json({ ok: false, error: 'server error' });
  }
}

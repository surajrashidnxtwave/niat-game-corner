// Copy TopIn tech scores (Backend Development + Algorithms) from Metabase into table tech_scores,
// for the Tech profile on the student marathon (/marathon.html, api/marathon.js).
// Usage: node --env-file=.env.prod.local scripts/tech-scores.mjs [batch-like]   (default 'CDU%')
// Needs DATABASE_URL, METABASE_URL, METABASE_USER_EMAIL, METABASE_PASSWORD in the environment.
// Safe to run again: rows are replaced with the newest averages. Only students already in the database are written.
import { neon } from '@neondatabase/serverless';

const need = ['DATABASE_URL', 'METABASE_URL', 'METABASE_USER_EMAIL', 'METABASE_PASSWORD'].filter(k => !process.env[k]);
if (need.length) { console.error('Missing env:', need.join(', ')); process.exit(1); }
const like = process.argv[2] || 'CDU%';
if (!/^[A-Za-z0-9 %_-]{1,40}$/.test(like)) { console.error('Bad batch pattern'); process.exit(1); }

const base = process.env.METABASE_URL.replace(/\/$/, '');
const login = await fetch(base + '/api/session', { method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ username: process.env.METABASE_USER_EMAIL, password: process.env.METABASE_PASSWORD }) });
if (!login.ok) { console.error('Metabase login failed', login.status); process.exit(1); }
const { id: session } = await login.json();

// Metabase DB 189 "Content Bases" (BigQuery). user_section_score_percentage is 0-1.
const query = `
select upper(niat_id) as id,
  round(100*avg(case when tech_stack='BACKEND_DEVELOPMENT' then user_section_score_percentage end)) as backend,
  round(100*avg(case when tech_stack='DESIGN_AND_ANALYSIS_OF_ALGORITHMS' then user_section_score_percentage end)) as algo,
  count(distinct case when tech_stack='BACKEND_DEVELOPMENT' then assessment_id end) as backend_n,
  count(distinct case when tech_stack='DESIGN_AND_ANALYSIS_OF_ALGORITHMS' then assessment_id end) as algo_n
from content_bases_metabase.z_niat_learning_performance_details_for_topin_assessments_updated_details
where batch_name like '${like}' and niat_id like 'N%'
  and tech_stack in ('BACKEND_DEVELOPMENT','DESIGN_AND_ANALYSIS_OF_ALGORITHMS')
group by 1`;
const r = await fetch(base + '/api/dataset/json', { method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded', 'X-Metabase-Session': session },
  body: 'query=' + encodeURIComponent(JSON.stringify({ database: 189, type: 'native', native: { query } })) });
if (!r.ok) { console.error('Metabase query failed', r.status, (await r.text()).slice(0, 300)); process.exit(1); }
const rows = await r.json();
console.log('Metabase rows:', rows.length);

const num = v => v == null || v === '' ? null : Math.max(0, Math.min(100, Math.round(Number(v))));
const ids = rows.map(x => x.id), be = rows.map(x => num(x.backend)), al = rows.map(x => num(x.algo));
const bn = rows.map(x => Number(x.backend_n) || 0), an = rows.map(x => Number(x.algo_n) || 0);
const sql = neon(process.env.DATABASE_URL);
const done = await sql`
  INSERT INTO tech_scores (student_id, backend, algo, backend_n, algo_n, updated_at)
  SELECT s.id, x.be, x.al, x.bn, x.an, now()
  FROM unnest(${ids}::text[], ${be}::int[], ${al}::int[], ${bn}::int[], ${an}::int[]) AS x(id, be, al, bn, an)
  JOIN students s ON upper(s.roll) = x.id
  ON CONFLICT (student_id) DO UPDATE SET backend = EXCLUDED.backend, algo = EXCLUDED.algo,
    backend_n = EXCLUDED.backend_n, algo_n = EXCLUDED.algo_n, updated_at = now()
  RETURNING student_id`;
console.log('Written:', done.length, 'students');

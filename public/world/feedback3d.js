/* Village (3D world, demo accounts only): "Feedback" any time + "Log out".
   Feedback mirrors the 2D sidebar Feedback page (renderGeneralFeedback in index.html): pick Brain Gym, Drive School or English Adda
   (English only if it is open for the batch), then that section's own 11-star sheet. Saved exactly like the 2D one:
   POST /api/feedback { token, kind:'general', rating 1-11, comment, meta: { why, best, product: bg|dv|en, more, voice } }.
   It never counts as a session, lesson or day rating. It is optional, so it can be closed.
   The star lines and question cards are copies of STAR_TXT / BG_SETS (index.html), STARS / DV_SETS (drive.js) and
   ADDA_STARS / ADDA_SETS (english.js). Card labels are what the admin counts: keep them in step with those files.
   Log out mirrors askLogout / signOut in index.html: save Brain Gym progress (syncNow), clear bg_auth + bg_v1, then the login screen. */
(function () {
  const ME = (window.GCW && GCW.me) || null;
  if (!ME) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function api(path, body, ms) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms || 8000);
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
      let j = null; try { j = await r.json(); } catch (e) {}
      return { status: r.status, j: j || {} };
    } catch (e) { return { status: 0, j: {} }; } finally { clearTimeout(t); }
  }
  const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };

  /* ---------------- the three sections: same lines and cards as the 2D sheets ---------------- */
  const FB_PLAYED = 'PLAYED';
  const STAR_TXT = { 11:'🚀 If ISRO calls, tell them my brain is ready for the Moon mission.', 10:'🧠 My brain deserves its own fan page now.',
    9:'🌙 Give me any puzzle. I’ll solve it in my sleep.', 8:'📣 I’m telling the whole hostel. They have to try this.',
    7:'🔥 Tomorrow can’t come fast enough.', 5:'👍 It was fine. Did its job.', 3:'😐 Meh. My brain was on airplane mode.',
    1:'😴 I’d rather watch the ceiling fan spin.' };
  const BG_SETS = {
    1: ['Ouch. What made it a waste of time?', [
      ['🐞','It didn’t work','Where did it break?',['Game froze','Slow to load','A button didn’t work','Wrong score']],
      ['🧗','Way too hard','What was too hard?',['The rules','The speed','The questions']],
      ['😴','Boring','What felt boring?',['Same games again','Too slow','No challenge']],
      ['🎯','Not useful for me','What would make it useful?',['Link it to my classes','Help for placements']]]],
    3: ['What kept your brain on airplane mode?', [
      ['🔁','Same games again','Which game?',FB_PLAYED],
      ['🧩','Rules were confusing','Which game?',FB_PLAYED],
      ['🥱','Too easy','Which game?',FB_PLAYED],
      ['⏳','Too long','How long feels right?',['5 minutes','10 minutes']]]],
    5: ['Fine is okay. What would make it a 7?', [
      ['🎮','New games','What kind?',['Word games','Number games','Memory games','Coding games']],
      ['🔥','Harder levels','Harder how?',['Less time','Tougher puzzles']],
      ['🎁','Better rewards','What reward?',['Badges','Avatars','Unlock games faster']],
      ['🤝','Play with friends','How?',['1 vs 1 match','Batch contest']]]],
    7: ['What will bring you back tomorrow?', [
      ['🔥','My streak','What about it?',['Don’t want to break it','Want a longer one']],
      ['🔓','The next game to unlock','What pulls you?',['Curious what’s next','Want all the games']],
      ['🏆','Beating my score','In which game?',FB_PLAYED],
      ['🎯','The 15-minute goal','What works?',['Short enough to finish','Filling the ring','The reward chest']]]],
    8: ['What would you tell your friends about?', [
      ['🎮','A game I loved','Which one?',FB_PLAYED],
      ['🧠','It trains my brain','Which part?',['Memory','Focus','Thinking fast']],
      ['⏱️','Only 15 minutes a day','Why does that work?',['Fits between classes','Easy to keep going']],
      ['🏆','The leaderboard','What do you like?',['Seeing my rank','Beating my batch']]]],
    9: ['What made you feel this sharp?', [
      ['🧩','Solving a hard one','In which game?',FB_PLAYED],
      ['⚡','Getting faster','How?',['Quicker answers','Fewer mistakes']],
      ['📈','Levelling up','What happened?',['New level','New best score','Unlocked a game']],
      ['💡','Finding a trick','What did you find?',['A pattern','A shortcut','A way to remember']]]],
    10: ['Fan-page worthy! What was the best moment?', [
      ['🎉','A new best score','In which game?',FB_PLAYED],
      ['🤯','An aha moment','In which game?',FB_PLAYED],
      ['🔓','Unlocking a game','Tell us in a line',[]],
      ['🎁','The reward chest','What did you like?',['The surprise','The coins']]]],
    11: ['Mission ready! What would make Game Corner legendary?', [
      ['🚀','Bigger challenges','Like what?',['Weekly mega puzzle','Boss level','Timed contest']],
      ['🏅','Compete with other colleges','How?',['College leaderboard','College vs college contest']],
      ['🛠️','Help make new games','How?',['Suggest a game','Vote on new games']],
      ['🎓','Link it to my classes','Which subject?',['Python','Aptitude','Placements']]]]
  };
  const DV_STARS = { 11: '🛸 Turbo, start the flying car. Next stop: my dream job.', 10: '✍️ I could teach this lesson myself. Turbo wants my autograph.',
    9: '💪 Exams? Hard days? Bring it on.', 8: '📲 This lesson is going straight to my best friend.', 7: '🔥 Next lesson? I’m coming early.',
    5: '👍 It was fine. I learned a thing.', 3: '😐 Meh. My mind went for a walk.', 1: '🛑 Engine off. Waste of my time.' };
  const DV_SETS = {
    1: ['Ouch. What made it a waste?', [
      ['🐞', 'It didn’t work', 'What went wrong?', ['Voice didn’t play', 'Slow to load', 'A button didn’t work', 'Lost my answers']],
      ['⏳', 'Way too long', 'Which part?', ['The story', 'The questions', 'Typing answers']],
      ['😕', 'Didn’t get the point', 'What was unclear?', ['The main idea', 'The example', 'What to do next']],
      ['🎯', 'Not for me', 'Why not?', ['Too basic', 'Not my problem']]]],
    3: ['What made your mind go for a walk?', [
      ['📖', 'Too much reading', 'What would help?', ['Shorter story', 'Turbo reads it to me']],
      ['⌨️', 'Too much typing', 'What would help?', ['Tap answers', 'Fewer questions']],
      ['🔁', 'Heard it before', 'Which part?', ['The idea', 'The example', 'The tips']],
      ['🧩', 'Confusing', 'What was confusing?', ['A question', 'The story', 'What to do next']]]],
    5: ['You learned a thing. What would make it a 7?', [
      ['🏫', 'Examples from my college life', 'About what?', ['Exams', 'Hostel life', 'Friends', 'Placements']],
      ['🎮', 'More games', 'What kind?', ['Quick quiz', 'Pick a side', 'Story choices']],
      ['✂️', 'Shorter lesson', 'How short?', ['5 minutes', 'Less reading']],
      ['👥', 'See my batch’s answers', 'What would you like to see?', ['Batch answers', 'How I compare']]]],
    7: ['What’s pulling you to the next lesson?', [
      ['🏎️', 'Turbo', 'What about him?', ['His jokes', 'His voice', 'His tips']],
      ['📖', 'The stories', 'What about them?', ['They feel real', 'Want to know the next one']],
      ['🛠️', 'Tips I can use', 'Where?', ['Exams', 'Daily study', 'Friends']],
      ['🔥', 'My streak', 'What about it?', ['Don’t want to break it', 'The points']]]],
    8: ['What would you share from this lesson?', [
      ['📖', 'The story', 'Why share it?', ['Felt real', 'Made me think', 'Funny']],
      ['⚖️', 'Take a Stand', 'Why share it?', ['Good question to argue', 'Want my friend’s view']],
      ['🛠️', 'A tip', 'For what?', ['Exams', 'Habits', 'Focus']],
      ['🏎️', 'Turbo', 'What about him?', ['His jokes', 'His tips']]]],
    9: ['What made you feel ready?', [
      ['🧠', 'A new way to think', 'About what?', ['Mistakes', 'Hard work', 'Marks']],
      ['📋', 'The plan I made', 'What kind?', ['Study plan', 'If-then plan', 'Daily habit']],
      ['💪', 'A story like mine', 'How?', ['Same problem as me', 'Gave me hope']]]],
    10: ['What was the best part of today’s lesson?', [
      ['📖', 'The story', 'What made it good?', ['Felt real', 'Made me think', 'Funny']],
      ['❓', 'A question', 'What did it do?', ['Made me think', 'Changed my mind']],
      ['⚖️', 'Take a Stand', 'What did you like?', ['Picking a side', 'Seeing other views']],
      ['🏎️', 'Turbo', 'What about him?', ['His jokes', 'His voice', 'His tips']]]],
    11: ['Flying car ready! What would make Drive School legendary?', [
      ['🗣️', 'Chat with Turbo', 'About what?', ['My doubts', 'A daily check-in']],
      ['🏆', 'Real-life challenges', 'Like what?', ['7-day challenge', 'Habit tracker', 'Batch challenge']],
      ['👥', 'Learn with friends', 'How?', ['Study group', 'Live debate']],
      ['🎓', 'Hear from real people', 'Who?', ['Seniors', 'Toppers', 'People from companies']]]]
  };
  const ADDA_STARS = { 11: '📺 If Netflix calls, tell them I’m ready to check their English subtitles.', 10: '🧑‍🏫 Next English class, I might help the teacher.',
    9: '💼 Bring on the job emails. HR will reply “You’re hired.”', 8: '📲 Friends, send me your WhatsApp messages. I’ll fix the English.',
    7: '🔥 See you tomorrow, Mithu. Same time.', 5: '👍 Fine. Did the job.', 3: '😐 Meh. Even Mithu looked bored.', 1: '🥱 I’d rather count crows on the wall.' };
  const ADDA_SETS = {
    1: ['Ouch. What went wrong?', [
      ['🐞', 'It didn’t work', 'What went wrong?', ['Sound didn’t play', 'Slow to load', 'A button didn’t work', 'Wrong score']],
      ['🧗', 'Way too hard', 'What was hard?', ['New words', 'Grammar', 'The clock', 'Listening']],
      ['😴', 'Boring', 'What felt boring?', ['Same sentences', 'Too long', 'No challenge']],
      ['🎯', 'Not useful for me', 'What would help?', ['English for jobs', 'Emails and chats', 'Exam English']]]],
    3: ['What made even Mithu bored?', [
      ['🥱', 'Too easy', 'Which game?', FB_PLAYED],
      ['🧩', 'Rules were confusing', 'Which game?', FB_PLAYED],
      ['🔁', 'Same sentences again', 'Which game?', FB_PLAYED],
      ['⏳', 'Too long', 'What would help?', ['Fewer items', 'Shorter rounds']]]],
    5: ['Fine is okay. What would make it a 7?', [
      ['🎮', 'More games', 'What kind?', ['Word games', 'Story games', 'Listening games', 'Writing games']],
      ['📚', 'Words I need', 'Which words?', ['Job words', 'College words', 'Daily life words']],
      ['🔥', 'Harder rounds', 'Harder how?', ['Less time', 'Harder words', 'Longer sentences']],
      ['🤝', 'Play with friends', 'How?', ['1 vs 1', 'Batch contest']]]],
    7: ['What will bring you back tomorrow?', [
      ['🔥', 'My streak', 'What about it?', ['Don’t want to break it', 'Want a longer one']],
      ['🦜', 'Mithu', 'What about him?', ['His jokes', 'His voice', 'His tips']],
      ['🎮', 'A game I like', 'Which one?', FB_PLAYED],
      ['📈', 'Levelling up', 'What pulls you?', ['Close to the next level', 'Beating my best', 'Rush mode']]]],
    8: ['What would you tell your friends about?', [
      ['🎮', 'A game I loved', 'Which one?', FB_PLAYED],
      ['📚', 'Useful words', 'Useful for what?', ['Jobs', 'College', 'Chats and emails']],
      ['🦜', 'Mithu', 'What about him?', ['His jokes', 'His voice', 'His tips']],
      ['⏱️', 'Quick and fun', 'What works?', ['Only 15 minutes', 'Feels like a game']]]],
    9: ['Job-ready feels good! What got better today?', [
      ['📚', 'My words', 'Which game helped?', FB_PLAYED],
      ['✍️', 'My grammar', 'Which game helped?', FB_PLAYED],
      ['📖', 'My reading', 'Which game helped?', FB_PLAYED],
      ['👂', 'My listening', 'Which game helped?', FB_PLAYED]]],
    10: ['What was the best moment today?', [
      ['🎉', 'A new best score', 'In which game?', FB_PLAYED],
      ['📈', 'A level up', 'Which skill?', ['Words', 'Grammar', 'Reading', 'Listening', 'Writing']],
      ['💪', 'Getting a hard one right', 'In which game?', FB_PLAYED],
      ['🦜', 'Mithu made me laugh', 'What did he say?', []]]],
    11: ['Netflix-ready! What would make English Adda legendary?', [
      ['🎬', 'Learn from shows', 'From what?', ['Movie clips', 'Song lines', 'Web series']],
      ['💼', 'Interview English', 'For what?', ['Introduce myself', 'Common questions', 'Group discussion']],
      ['🏆', 'Contests', 'What kind?', ['Batch contest', 'College vs college']],
      ['📲', 'A new word every day', 'When?', ['Morning', 'Before class', 'At night']]]]
  };
  const FB_THANKS = {
    low: ['Sorry it was a bad one. Thanks for telling us. We read every answer.', 'That’s on us. This goes straight to the team.'],
    mid: ['Thanks! Your idea goes straight to the team.', 'Noted. Let’s make the next one a 7.'],
    high: ['You just made the team’s day. Thank you!', 'That’s the dream. Thanks for the boost!', 'Best feedback ever. See you next time!']
  };
  const fbBand = s => s >= 7 ? 'high' : s >= 5 ? 'mid' : 'low';
  const fbSplit = ans => ans.stars >= 7 && ans.stars <= 10 ? { why: [], best: ans.tiles } : { why: ans.tiles, best: [] };

  /* "the games played" chips. Brain Gym: this session's games (bg_v1 sess), else games played before, else the starter games.
     English Adda: today's games (ea_rate), like Adda.fb.played(). Drive School has none (same as 2D). */
  const BG_NAMES = { 'word-spread':'Word Spread', 'beat-the-7':'Beat the 7', 'missing-link':'Missing Link', 'link-grid':'Link Grid', 'wiki-hop':'Wiki Hop',
    'recall-rebuild':'Recall Rebuild', 'back-track':'Back Track', 'symbol-sprint':'Symbol Sprint', 'rule-switch':'Rule Switch', 'robot-path':'Robot Path',
    'fallacy-hunt':'Fallacy Hunt', 'argue-back':'Argue Back', 'trust-or-check':'Trust or Check', 'source-check':'Source Check', 'taste-test':'Taste Test',
    'color-clash':'Color Clash', 'seen-it':'Seen It?', 'bug-tracker':'Bug Tracker', 'you-or-ai':'You or AI?', 'code-review':'Code Review',
    'hint-ladder':'Hint Ladder', 'right-tool':'Right Tool' };
  const BG_START = ['word-spread', 'beat-the-7', 'missing-link', 'link-grid', 'recall-rebuild', 'back-track', 'symbol-sprint', 'color-clash'];
  function bgPlayed() {
    const S = load('bg_v1') || {};
    let ids = (S.sess && S.sess.games && S.sess.games.length) ? S.sess.games : Object.keys(S.g || {}).filter(id => (S.g[id] || {}).plays);
    if (!ids.length) ids = BG_START;
    return ids.map(id => BG_NAMES[id]).filter(Boolean).slice(0, 8);
  }
  const ADDA_NAMES = { pairup: 'Dive', realfake: 'Real or Fake', echo: 'Echo', flick: 'Hop', express: 'Express', post: 'Pigeon Post', munch: 'Munch', vault: 'Word Vault', groups: 'Word Groups' };
  const istDay = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);
  function addaPlayed() {
    const r = load('ea_rate');
    const ids = r && r.id === ME.id && r.day === istDay() ? (r.games || []) : [];
    return ids.map(id => ADDA_NAMES[id]).filter(Boolean).slice(0, 8);
  }
  /* English Adda is listed only when it is open for the batch: same rule as Adda.isOpen() in english.js
     (cached answer in localStorage ea_open, else ask /api/english "state": 200 = open, 403 = not open). */
  let addaOpen = (() => { const o = load('ea_open'); return o && o.id === ME.id ? o.v : null; })();
  async function checkAdda() {
    if (addaOpen !== null) return addaOpen;
    const r = await api('/api/english', { action: 'state', token: ME.token });
    if (r.status === 200 && r.j.ok) addaOpen = true; else if (r.status === 403) addaOpen = false;
    if (addaOpen !== null) { try { localStorage.setItem('ea_open', JSON.stringify({ id: ME.id, v: addaOpen })); } catch (e) {} }
    return addaOpen === true;
  }
  function sections() {
    const out = [
      { id: 'bg', name: 'Brain Gym', sub: 'Brain games and your daily workout', host: ['💪', 'Coach'], accent: '#6D4AFF', stars: STAR_TXT, sets: BG_SETS, played: bgPlayed },
      { id: 'dv', name: 'Drive School', sub: 'Lessons with Turbo', host: ['🏎️', 'Turbo'], accent: '#7C4DFF', stars: DV_STARS, sets: DV_SETS, played: () => [] }];
    if (addaOpen === true) out.push({ id: 'en', name: 'English Adda', sub: 'English games with Mithu', host: ['🦜', 'Mithu'], accent: '#14A37F', stars: ADDA_STARS, sets: ADDA_SETS, played: addaPlayed });
    return out;
  }

  /* ---------------- styles (prefixed fb3- so the village's own classes stay untouched) ---------------- */
  const css = `
.fb3 { position:fixed; inset:0; z-index:40; display:flex; align-items:center; justify-content:center; padding:16px; background:rgba(23,20,43,.42);
  opacity:0; transition:opacity 200ms ease; font-family:'Plus Jakarta Sans',system-ui,sans-serif; color:#17142B; -webkit-user-select:text; user-select:text; }
.fb3.on { opacity:1; }
.fb3 * { box-sizing:border-box; }
.fb3 button { font-family:inherit; color:inherit; border:0; cursor:pointer; }
.fb3-box { position:relative; width:min(460px,100%); max-height:min(760px, calc(100dvh - 32px)); overflow:auto; overscroll-behavior:contain; background:#fff; border-radius:24px;
  padding:20px 18px 18px; box-shadow:0 24px 60px rgba(23,20,43,.35); transform:translateY(14px) scale(.98); transition:transform 320ms cubic-bezier(.23,1,.32,1); --fa:#6D4AFF; }
.fb3.on .fb3-box { transform:none; }
.fb3-x { position:absolute; right:12px; top:12px; width:36px; height:36px; border-radius:50%; background:#F1EFF9; font-size:16px; z-index:2; }
.fb3 h2 { font:800 30px/1 'Barlow Condensed',sans-serif; margin:0 44px 0 0; letter-spacing:.3px; }
.fb3 .fb3-sub { color:#6B6785; font-size:13.5px; font-weight:600; margin:6px 0 14px; line-height:1.4; }
.fb3-safe { display:inline-block; font-size:12px; font-weight:700; color:#4B4670; background:#F3F1FC; border-radius:10px; padding:5px 9px; margin:0 0 12px; }
.fb3-steps { display:flex; gap:6px; list-style:none; padding:0; margin:0 44px 14px 0; }
.fb3-steps li { flex:1; font-size:11px; font-weight:800; color:#9C97B8; text-transform:uppercase; letter-spacing:.06em; }
.fb3-steps li::before { content:''; display:block; height:6px; border-radius:3px; background:#ECEAF6; margin-bottom:5px; }
.fb3-steps li.on { color:var(--fa); } .fb3-steps li.on::before { background:var(--fa); }
.fb3-head { display:flex; align-items:center; justify-content:space-between; gap:10px; font-size:13px; font-weight:700; color:#6B6785; margin:0 44px 10px 0; }
.fb3-link { background:none !important; color:var(--fa) !important; font-weight:800; font-size:13px; padding:4px 0; }
.fb3-secs { display:grid; gap:8px; }
.fb3-sec { display:flex; align-items:center; gap:12px; width:100%; padding:12px 14px 12px 12px; border-radius:16px; text-align:left; background:#F7F6FD; box-shadow:inset 0 0 0 1.5px #ECEAF6;
  transition:transform 140ms cubic-bezier(.23,1,.32,1), box-shadow 160ms ease; }
.fb3-sec:active { transform:scale(.98); }
.fb3-sec .av { width:46px; height:46px; flex:none; border-radius:14px; display:grid; place-items:center; font-size:26px; background:color-mix(in srgb, var(--sa) 16%, #fff); }
.fb3-sec b { display:block; font-size:16px; } .fb3-sec small { display:block; font-size:12.5px; color:#6B6785; font-weight:600; margin-top:1px; }
.fb3-sec .go { margin-left:auto; font-size:24px; color:var(--sa); font-weight:800; }
.fb3-lad { display:grid; gap:6px; }
.fb3-lad .zone { display:grid; gap:3px; border-radius:18px; padding:6px; }
.fb3-lad .zone small { display:block; padding:2px 8px 4px; font-size:10.5px; font-weight:800; letter-spacing:.07em; text-transform:uppercase; color:#6B6785; }
.fb3-lad .zhi { background:linear-gradient(160deg, rgba(255,176,32,.16), rgba(242,120,159,.16)); box-shadow:inset 0 0 0 1.5px rgba(255,140,60,.35); }
.fb3-lad .zhi small { color:#C2410C; }
.fb3-lad .zmid { background:rgba(23,20,43,.05); } .fb3-lad .zlo { background:rgba(23,20,43,.03); }
.fb3-rung { display:flex; align-items:center; gap:12px; width:100%; padding:10px 12px; border-radius:14px; text-align:left; background:rgba(255,255,255,.85); box-shadow:inset 0 0 0 1px #E6E3F3;
  transition:transform 160ms cubic-bezier(.23,1,.32,1), background-color 160ms ease; }
.fb3-rung:active { transform:scale(.98); }
.fb3-rung .n { flex:none; width:44px; font:800 26px/1 'Barlow Condensed',sans-serif; }
.fb3-rung .n i { font-style:normal; font-size:15px; color:#FFB020; margin-left:1px; }
.fb3-rung .t { flex:1; font-size:14.5px; font-weight:700; line-height:1.35; color:#2E2A48; }
.fb3-lad.folded .zone:not(:has(.on)), .fb3-lad.folded .fb3-rung:not(.on), .fb3-lad.folded .zone small { display:none; }
.fb3-lad.folded .zone { padding:0; background:none; box-shadow:none; }
.fb3-rung.on { background:#17142B; box-shadow:none; } .fb3-rung.on .n, .fb3-rung.on .t { color:#fff; }
.fb3-rung.on.hi6 { background:linear-gradient(120deg, #FF8A2A, #F2589D); }
.fb3-chg { display:block; margin:6px auto 0; font-size:12.5px; font-weight:800; color:var(--fa) !important; background:none !important; height:30px; }
.fb3-q { margin:14px 0 4px; font:800 22px/1.15 'Barlow Condensed',sans-serif; text-align:center; }
.fb3-qs { text-align:center; color:#6B6785; font-size:12.5px; font-weight:600; margin:0 0 10px; }
.fb3-cards { display:grid; grid-template-columns:repeat(auto-fill, minmax(118px, 1fr)); gap:8px; }
.fb3-cards button { padding:12px 8px; border-radius:16px; background:#fff; box-shadow:inset 0 0 0 1.5px #E6E3F3; font-weight:800; font-size:13px; line-height:1.25; text-align:center;
  transition:transform 160ms cubic-bezier(.23,1,.32,1), box-shadow 160ms ease, background-color 160ms ease; }
.fb3-cards button span { display:block; font-size:24px; margin-bottom:4px; }
.fb3-cards button.on { box-shadow:inset 0 0 0 2px var(--fa); background:color-mix(in srgb, var(--fa) 9%, #fff); }
.fb3-cards button:active { transform:scale(.97); }
.fb3-more { margin-top:12px; } .fb3-more b { display:block; font-size:13px; margin-bottom:8px; }
.fb3-chips { display:flex; flex-wrap:wrap; gap:6px; }
.fb3-chips button { height:34px; padding:0 12px; border-radius:17px; background:#fff; box-shadow:inset 0 0 0 1px #DDD9EE; font-size:13px; font-weight:700; }
.fb3-chips button.on { background:var(--fa); box-shadow:none; color:#fff; }
.fb3 textarea { width:100%; margin-top:12px; min-height:62px; border-radius:14px; border:1px solid #E1DDF0; padding:10px 12px; font:600 14px/1.4 'Plus Jakarta Sans',sans-serif; resize:none; background:#fff; color:#17142B; }
.fb3 textarea:focus { outline:2px solid color-mix(in srgb, var(--fa) 45%, #fff); outline-offset:0; }
.fb3-send { display:block; width:100%; margin-top:14px; height:52px; border-radius:16px; background:var(--fa); color:#fff !important; font-weight:800; font-size:16px;
  box-shadow:inset 0 -3px 0 rgba(0,0,0,.18); transition:transform 140ms cubic-bezier(.23,1,.32,1), opacity 160ms ease; }
.fb3-send:active { transform:scale(.98); } .fb3-send:disabled { opacity:.45; cursor:default; transform:none; }
.fb3-send.dark { background:#17142B; } .fb3-send.light { background:#F1EFF9; color:#17142B !important; box-shadow:none; }
.fb3-err { text-align:center; color:#B42318; font-size:12.5px; font-weight:700; margin-top:8px; min-height:16px; }
.fb3-done { text-align:center; padding-top:6px; }
.fb3-done .big { font-size:54px; line-height:1; } .fb3-done h2 { margin:10px 0 12px; text-align:center; }
.fb3-host { display:flex; gap:12px; align-items:flex-start; text-align:left; background:#F7F6FD; border-radius:16px; padding:12px; }
.fb3-host .av { width:42px; height:42px; flex:none; border-radius:13px; display:grid; place-items:center; font-size:24px; background:#fff; }
.fb3-host p { margin:0; font-size:14px; font-weight:600; line-height:1.4; } .fb3-host p b { display:block; font-size:12px; color:var(--fa); text-transform:uppercase; letter-spacing:.06em; }
.fb3-sum { margin-top:10px; font-size:13.5px; color:#4B4670; display:grid; gap:4px; }
.fb3-ask { text-align:center; } .fb3-ask .big { font-size:46px; line-height:1; margin-top:4px; }
.fb3-ask h2 { margin:10px 0 6px; text-align:center; }
@media (max-width:520px) {
  .fb3 { align-items:flex-end; padding:0; }
  .fb3-box { width:100%; max-height:calc(100dvh - 40px); border-radius:22px 22px 0 0; padding:18px 14px calc(16px + env(safe-area-inset-bottom)); transform:translateY(40px); }
  .fb3-rung .t { font-size:13.5px; } .fb3-rung { padding:9px 10px; }
}
@media (prefers-reduced-motion:reduce) { .fb3, .fb3-box { transition:none; } .fb3-box { transform:none; } }
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* ---------------- overlay ---------------- */
  let wrap = null, box = null, onClose = null;
  function openOverlay(accent) {
    closeOverlay(true);
    wrap = document.createElement('div'); wrap.className = 'fb3'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
    wrap.innerHTML = '<div class="fb3-box"><button class="fb3-x" aria-label="Close">✕</button><div class="fb3-in"></div></div>';
    document.body.appendChild(wrap);
    box = wrap.querySelector('.fb3-in'); setAccent(accent);
    try { window.dispatchEvent(new Event('blur')); } catch (e) {}   // the village lets go of any held key / pedal
    wrap.addEventListener('pointerdown', e => { if (e.target === wrap) closeOverlay(); });
    wrap.querySelector('.fb3-x').onclick = () => closeOverlay();
    requestAnimationFrame(() => wrap && wrap.classList.add('on'));
    return box;
  }
  function setAccent(a) { if (wrap) wrap.querySelector('.fb3-box').style.setProperty('--fa', a || '#6D4AFF'); }
  function closeOverlay(now) {
    if (!wrap) return;
    const w = wrap; wrap = box = null; w.classList.remove('on');
    if (now) w.remove(); else setTimeout(() => w.remove(), 200);
    if (onClose) { const f = onClose; onClose = null; f(); }
  }
  // while it is open, keys never reach the village (it drives the kart with W A S D on window); typing still works. Escape closes.
  ['keydown', 'keyup'].forEach(t => document.addEventListener(t, e => {
    if (!wrap) return;
    e.stopPropagation();
    if (t === 'keydown' && e.key === 'Escape') closeOverlay();
  }, true));
  const top = () => { const b = wrap && wrap.querySelector('.fb3-box'); if (b) b.scrollTop = 0; };

  /* ---------------- Feedback ---------------- */
  async function openFeedback() {
    openOverlay('#6D4AFF');
    if (addaOpen === null) { pickSection(); await checkAdda(); if (box && !box.querySelector('.fb3-lad')) pickSection(); }
    else pickSection();
  }
  function pickSection() {
    if (!box) return;
    const secs = sections(); setAccent('#6D4AFF'); top();
    box.innerHTML = '<h2>Which part do you want to rate?</h2><div class="fb3-sub">Pick one. You can rate the others after.</div><div class="fb3-secs">'
      + secs.map(x => '<button class="fb3-sec" data-sec="' + x.id + '" style="--sa:' + x.accent + '"><span class="av" aria-hidden="true">' + x.host[0] + '</span><span><b>' + esc(x.name) + '</b><small>' + esc(x.sub) + '</small></span><span class="go" aria-hidden="true">›</span></button>').join('')
      + '</div>';
    box.querySelectorAll('[data-sec]').forEach(b => b.onclick = () => rateSection(secs.find(x => x.id === b.dataset.sec)));
  }
  function rateSection(x) {
    setAccent(x.accent); top();
    const played = x.played();
    const rung = n => '<button class="fb3-rung' + (n >= 7 ? ' hi6' : '') + '" role="radio" aria-checked="false" data-s="' + n + '"><span class="n">' + n + '<i>★</i></span><span class="t">' + esc(x.stars[n]) + '</span></button>';
    box.innerHTML = '<ol class="fb3-steps"><li class="on">Rate</li><li>Tell more</li><li>Done</li></ol>'
      + '<div class="fb3-head"><span>Rating <b>' + esc(x.name) + '</b></span><button class="fb3-link" data-back>Pick another</button></div>'
      + '<h2>How high does ' + esc(x.name) + ' go?</h2>'
      + '<div class="fb3-sub">Most apps stop at 5 stars. Ours go to 11. Tap the line that’s true for you. Takes 10 seconds.</div>'
      + '<span class="fb3-safe">🔒 Only the team sees this. It never changes your points.</span>'
      + '<div class="fb3-lad" role="radiogroup" aria-label="' + esc(x.name) + ' rating, 1 to 11 stars"><div class="zone zhi"><small>Beyond 5 ✨ What great looks like</small>' + [11, 10, 9, 8, 7].map(rung).join('') + '</div>'
      + '<div class="zone zmid"><small>The baseline</small>' + rung(5) + '</div><div class="zone zlo"><small>Not there yet</small>' + [3, 1].map(rung).join('') + '</div></div>'
      + '<div class="fb3-tell"></div>'
      + '<button class="fb3-send" disabled>Pick a line to rate</button><div class="fb3-err"></div>';
    const q = s => box.querySelector(s), lad = q('.fb3-lad'), tell = q('.fb3-tell'), steps = box.querySelectorAll('.fb3-steps li');
    q('[data-back]').onclick = pickSection;
    let stars = 0, pick = null, chips = [], note = '', busy = false;
    const cards = () => { const set = x.sets[stars]; return set ? set[1].concat([['💬', 'Something else', 'Tell us in a line', []]]).map(c => ({ icon: c[0], label: c[1], q: c[2], opts: c[3] === FB_PLAYED ? played : c[3] })) : []; };
    const more = () => {
      const set = x.sets[stars], c = pick == null ? null : cards()[pick];
      tell.innerHTML = '<button class="fb3-chg">Change my rating</button><div class="fb3-q">' + esc(set[0]) + '</div>'
        + '<div class="fb3-qs">Almost done. Pick the main reason. Optional.</div>'
        + '<div class="fb3-cards" role="radiogroup" aria-label="' + esc(set[0]) + '">' + cards().map((k, i) => '<button role="radio" aria-checked="' + (pick === i) + '" class="' + (pick === i ? 'on' : '') + '" data-i="' + i + '"><span aria-hidden="true">' + k.icon + '</span>' + esc(k.label) + '</button>').join('') + '</div>'
        + (c ? '<div class="fb3-more"><b>' + esc(c.q) + '</b>' + (c.opts.length ? '<div class="fb3-chips">' + c.opts.map(o => '<button aria-pressed="' + chips.includes(o) + '" class="' + (chips.includes(o) ? 'on' : '') + '">' + esc(o) + '</button>').join('') + '</div>' : '') + '</div>' : '')
        + '<textarea maxlength="300" rows="2" aria-label="Note" placeholder="' + (c && !c.opts.length ? 'Tell us in a line (optional)' : 'Add a note (optional)') + '"></textarea>';
      const ta = tell.querySelector('textarea'); ta.value = note; ta.oninput = () => { note = ta.value; };
      tell.querySelector('.fb3-chg').onclick = () => { lad.classList.remove('folded'); tell.innerHTML = ''; };
      tell.querySelectorAll('.fb3-cards button').forEach(b => b.onclick = () => {
        const i = +b.dataset.i; if (pick === i) pick = null; else { pick = i; chips = []; }
        more();
      });
      tell.querySelectorAll('.fb3-chips button').forEach(b => b.onclick = () => {
        const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
        if (on) chips.push(b.textContent); else chips.splice(chips.indexOf(b.textContent), 1);
      });
    };
    lad.querySelectorAll('.fb3-rung').forEach(b => b.onclick = () => {
      if (lad.classList.contains('folded')) return;
      const was = stars; stars = +b.dataset.s;
      lad.querySelectorAll('.fb3-rung').forEach(r => { r.classList.toggle('on', r === b); r.setAttribute('aria-checked', r === b); });
      if (stars !== was) { pick = null; chips = []; note = ''; }
      lad.classList.add('folded'); steps[1].classList.add('on'); more();
      const s = q('.fb3-send'); s.disabled = false; s.textContent = 'Send feedback';
    });
    q('.fb3-send').onclick = async () => {
      if (!stars || busy) return;
      const btn = q('.fb3-send'), c = pick == null ? null : cards()[pick];
      const ans = { stars, tiles: c ? [c.label] : [], more: {}, text: note.trim().slice(0, 500), voice: null };
      if (c && chips.length) ans.more[c.label] = chips.slice();
      busy = true; btn.disabled = true; btn.textContent = 'Sending…'; q('.fb3-err').textContent = '';
      // the same body as the 2D sidebar Feedback page (rateSection in index.html)
      const r = await api('/api/feedback', { token: ME.token, kind: 'general', rating: ans.stars, comment: ans.text || null,
        meta: Object.assign(fbSplit(ans), { product: x.id, more: ans.more, voice: ans.voice }) });
      busy = false;
      if (!box || !btn.isConnected) return;
      if (!(r.status === 200 && r.j.ok)) {
        btn.disabled = false; btn.textContent = 'Couldn’t send. Try again';
        q('.fb3-err').textContent = r.status === 401 ? 'Please log in again to send feedback.' : r.j.error || 'Check your internet and try again.';
        return;
      }
      const lines = FB_THANKS[fbBand(stars)], line = lines[Math.floor(Math.random() * lines.length)];
      top();
      box.innerHTML = '<ol class="fb3-steps"><li class="on">Rate</li><li class="on">Tell more</li><li class="on">Done</li></ol>'
        + '<div class="fb3-done"><div class="big">' + (stars >= 8 ? '🚀' : stars >= 5 ? '🙌' : '🛠️') + '</div><h2>Thank you!</h2>'
        + '<div class="fb3-host"><span class="av" aria-hidden="true">' + x.host[0] + '</span><p><b>' + esc(x.host[1]) + '</b>' + esc(line) + '</p></div>'
        + '<div class="fb3-sum"><div>Your rating: <b>' + stars + ' ★</b></div>'
        + (c ? '<div>Main reason: <b>' + esc(c.label) + '</b>' + (chips.length ? ' (' + esc(chips.join(', ')) + ')' : '') + '</div>' : '') + '</div></div>'
        + '<button class="fb3-send light" data-again>Rate another part</button><button class="fb3-send dark" data-done>Back to the village</button>';
      box.querySelector('[data-again]').onclick = pickSection;
      box.querySelector('[data-done]').onclick = () => closeOverlay();
    };
  }

  /* ---------------- Log out (askLogout + signOut in index.html) ---------------- */
  const LOGOUT_LOCAL = ['bg_auth', 'bg_v1', 'gc_user_v1'];   // bg_auth + bg_v1: what signOut clears; gc_user_v1: set by bridge.js from bg_auth
  const LOGOUT_SESSION = ['gc_classic', 'gc_world_back', 'gc_world_open', 'gc_world_snap'];
  const LOGOUT_TO = '/welcome.html';   // demo devices get the 3D login there (gc_demo_device); welcome's Log in falls back to the 2D /#login otherwise   // the login screen of the normal app (where the 2D Log out lands; welcome.html's "Log in" goes here too)
  // Brain Gym progress waiting on this device goes to the server first, like syncNow() before signOut (same body as syncBody())
  function syncBody() {
    const S = load('bg_v1'); if (!S) return null;
    const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const games = {};
    for (const [id, v] of Object.entries(S.g || {})) games[id] = { active: Math.floor(v.active || 0), best: Math.floor(v.best || 0), bestPct: Math.floor(v.bestPct || 0), plays: v.plays || 0, vol: Math.floor(v.vol || 0) };
    const hist = {}, cut = iso(new Date(Date.now() - 14 * 86400000));
    for (const [d, a] of Object.entries(S.hist || {})) if (d >= cut) hist[d] = Math.min(86400, Math.floor(a));
    return { action: 'sync', token: ME.token, games, plays: (S.pq || []).slice(0, 50), starts: (S.sq || []).slice(0, 50), hist, badges: S.badges || [] };
  }
  function logoutPlan() { return { sync: !!load('bg_v1'), removeLocal: LOGOUT_LOCAL.slice(), removeSession: LOGOUT_SESSION.slice(), to: LOGOUT_TO }; }
  async function doLogout(go) {
    const body = syncBody();
    if (body) await api('/api/student', body, 6000);
    try { if (window.GCW && GCW.flush) await GCW.flush(); } catch (e) {}   // world extras (avatar, karts, races...) to the server too   // whatever happens, log out after (2D: syncNow().finally(signOut))
    try { LOGOUT_LOCAL.forEach(k => localStorage.removeItem(k)); } catch (e) {}
    try { LOGOUT_SESSION.forEach(k => sessionStorage.removeItem(k)); } catch (e) {}
    (go || (u => location.replace(u)))(LOGOUT_TO);
  }
  function askLogout() {
    openOverlay('#17142B');
    box.innerHTML = '<div class="fb3-ask"><div class="big">👋</div><h2>Log out of Game Corner?</h2>'
      + '<div class="fb3-sub">Your progress is saved. It comes back when you log in again.</div>'
      + '<button class="fb3-send dark" data-yes>Log out</button><button class="fb3-send light" data-no>Cancel</button></div>';
    box.querySelector('[data-no]').onclick = () => closeOverlay();
    box.querySelector('[data-yes]').onclick = e => {
      const b = e.currentTarget; b.disabled = true; b.textContent = 'Logging out…';
      box.querySelector('[data-no]').disabled = true;
      doLogout();
    };
  }

  window.GCWFeedback = { open: openFeedback, logout: askLogout, close: () => closeOverlay(), isOpen: () => !!wrap, _plan: logoutPlan, _syncBody: syncBody };
})();

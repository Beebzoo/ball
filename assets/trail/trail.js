/* BALL 4 · TRANSFER TRAIL: the game (_plans/games-round.md, round 2). Follow a player's career move by move, one wrong step ends it.

   A player is named and you stand at his first club. "Where did he go next?", four clubs. Right and you move along the route, wrong
   and the run ends on the real rest of his career. Finish a career and a new man comes. The score is the moves you got right in
   the run. Three levels by fame, picked before a run. No clock: this one is for knowing, not for speed. Loaded by index.html
   (trlNeed) on the first open; the door, the store's load and save and the shelf's line are there, next to Club Expert's. A plain
   script with plain globals, like expert.js.

   THE SHAPE
     - assets/trail/ comes from _tools/build-trail.js: who's in it, the walk, and the three wrong clubs of every step, so a right
       answer can never be marked wrong and everyone gets the same options. The order is dealt here.
     - ball4-trail (trailStore, always read fresh): {v, best: {level: n}, runs: {level: n}, seen: {level: [Wikidata numbers]}}. best and
       runs follow the account (assets/sync/sync.js); seen is long and only a preference: it stays on the phone.
     - The rules are plain functions of the store and the rows (trlDeal, trlOptions, trlRecord…), so _tests/trail-test.js can run them.
     - TR is the run under way and TRD the last result; neither is saved. A reload is a run abandoned: the men it met are on seen,
       since they went on as they came up.
     - Steps are the permanent moves. A loan is never a step: it shows on the trail as a marked note before the question it comes
       ahead of, so nobody thinks it was missed.
     - The look is Career Path's route language: white roundels with a gold ring, our own patches, a solid gold line behind you and
       dashes ahead, and routeHTML itself on the cards that show a whole career. */

/* FIX/CAREER (4 Dec 2026, _plans/fix-career.md): the wrong clubs come from the right club's country and its years (trlWrong); the
   levels differ in more than fame: Easy is three clubs and the year, Normal four and the year, Hard four and no year; every level's
   best on the picker and the end card, which has Home; the Leave sheet is the shared one; and One step each (TR.party), two to six
   round one phone taking his next step in turn. */
const TRL_LEVELS = [["easy", "Easy", "Household names. Three clubs to pick from, and the year."], ["normal", "Normal", "You’ll know most of them. Four clubs, and the year."],
  ["hard", "Hard", "The small print of football. Four clubs, no year."]];
const TRL_TIER = { easy: "easy", normal: "normal", hard: "hard" };   // what a right answer is worth to progress
const TRL_N = { easy: 3, normal: 4, hard: 4 };                        // clubs on a question
const TRL_YEAR = { easy: true, normal: true, hard: false };            // the year he moved, as a hint
const TRL_RIGHT_MS = 620, TRL_WRONG_MS = 1700, TRL_RECENT = 40, TRL_STRIP_W = 330, TRL_TURN_MS = 1300;

let TR = null, TRD = null, TRL_TIMER = null, TRL_BUSY = null;
const TRL_DATA = { clubs: null, rows: {} };

/* ---------- the rules ---------- */
const trlBest = (s, level) => ((s.best || {})[level]) | 0;
const trlRuns = (s, level) => ((s.runs || {})[level]) | 0;
/* a row of the pack, read: the stops with their clubs, the walk (which stops are permanent) and the options of each step */
function trlMan(r, clubs){
  const club = i => ({ slug: clubs[i][0], name: clubs[i][1], cc: clubs[i][2] });
  const stops = r[4].map(s => Object.assign(club(s[0]), { from: s[1], to: s[2] || null, loan: !!s[3] }));
  return { q: r[0], n: r[1], born: r[2], nat: r[3], stops, walk: stops.map((s, i) => s.loan ? -1 : i).filter(i => i >= 0), wrong: r[5].map(t => t.map(club)) };
}
/* a man you haven't met. When the level runs out, anyone but the last TRL_RECENT you met */
function trlDeal(rows, s, level, rnd){
  rnd = rnd || Math.random;
  const seen = new Set((s.seen || {})[level] || []);
  let free = rows.filter(r => !seen.has(r[0]));
  if(!free.length){
    const list = (s.seen || {})[level] || [], keep = new Set(list.slice(-Math.min(TRL_RECENT, Math.floor(rows.length / 2))));
    free = rows.filter(r => !keep.has(r[0]));
    if(!free.length) free = rows;
  }
  return free[Math.floor(rnd() * free.length)];
}
/* on the seen list as he comes up, so an abandoned run counts as met */
function trlMark(s, level, q, cap){
  s.seen = s.seen || {};
  const list = (s.seen[level] || []).filter(x => x !== q);
  list.push(q);
  s.seen[level] = cap ? list.slice(Math.max(0, list.length - cap)) : list;
}
/* the clubs of step k: the next permanent stop and n - 1 wrong ones (four in all unless the level says three), in an order of
   the run's own */
function trlOptions(M, k, rnd, n){
  rnd = rnd || Math.random;
  const out = [Object.assign({ right: true }, M.stops[M.walk[k + 1]])].concat(trlWrong(M, k, rnd, (n || 4) - 1).map(c => Object.assign({ right: false }, c)));
  for(let i = out.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
/* THE WRONG CLUBS OF A STEP (fix/career; the audit had De Graafschap and Ajax offered for Tardelli in the 1970s). The pack bakes three a
   step, two from the right club's country and one from abroad, each checked at build time as a club he never played for in any
   source. Here the right club's country comes first and the abroad one last: this step's own from that country; then that country's
   clubs from his other steps (checked for him the same way) that were there within five years; then, only when he has too few, a
   club of that country some man in the pack was at within three years, never one of his and never one sharing a word of his clubs'
   names (Bayern II for a Bayern man); the step's own club abroad only when nothing else fits */
function trlWrong(M, k, rnd, want){
  const right = M.stops[M.walk[k + 1]], here = M.stops[M.walk[k]], cc = right.cc, y = right.from;
  const mine = new Set(M.stops.map(s => s.slug)), seen = new Set([right.name, here.name]), out = [];
  const shuffle = l => { const a = l.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const take = list => { for(const c of list){ if(out.length >= want) return; if(!c || mine.has(c.slug) || seen.has(c.name)) continue; out.push(c); seen.add(c.name); } };
  const E = trlEra(), fits = (c, r) => { const t = E.era.get(c.slug); return !!t && t.some(p => y >= p[0] - r && y <= p[1] + r); };
  const own = M.wrong[k] || [], home = c => !!cc && c.cc === cc;
  take(shuffle(own.filter(home)));
  if(out.length < want) take(shuffle(M.wrong.filter((t, j) => j !== k).flat().filter(c => home(c) && fits(c, 5))));
  if(out.length < want && cc){ const words = trlWords(M.stops); take(shuffle((E.pool.get(cc) || []).filter(c => fits(c, 3) && ![...trlWords([c])].some(w => words.has(w))))); }
  take(shuffle(own.filter(c => !home(c))));
  take(shuffle(M.wrong.flat()));
  return out;
}
/* a club's own words, from its slug: the common ones out, so Manchester United and Leeds United are two clubs, Bayern II one */
const TRL_COMMON = new Set(["club", "football", "united", "city", "town", "athletic", "atletico", "sporting", "real", "racing", "rovers", "wanderers", "county", "albion",
  "olympique", "deportivo", "union", "national", "team", "calcio", "sport", "sports", "dynamo", "dinamo", "spartak", "lokomotiv", "rapid", "royal", "young", "boys", "west", "north", "south", "east"]);
function trlWords(stops){
  const out = new Set();
  for(const s of stops) for(const w of String(s.slug || "").split("-")) if(w.length >= 4 && !TRL_COMMON.has(w)) out.add(w);
  return out;
}
/* who was where, from the packs that are loaded: every stop's years, and every baked wrong club's year (the build only offers a club
   that had players that year). pool: the clubs of a country */
let TRL_ERA = null;
function trlEra(){
  const lv = Object.keys(TRL_DATA.rows), sig = lv.map(l => l + TRL_DATA.rows[l].length).join();
  if(TRL_ERA && TRL_ERA.sig === sig && TRL_ERA.clubs === TRL_DATA.clubs) return TRL_ERA;
  const C = TRL_DATA.clubs || [], era = new Map(), pool = new Map(), now = new Date().getFullYear();
  const add = (i, a, b) => { const c = C[i]; if(!c || !a) return; const k = c[0];
    if(!era.has(k)){ era.set(k, []); if(c[2]){ if(!pool.has(c[2])) pool.set(c[2], []); pool.get(c[2]).push({ slug: k, name: c[1], cc: c[2] }); } }
    era.get(k).push([a, b || a]); };
  for(const l of lv) for(const r of TRL_DATA.rows[l]){
    const st = r[4] || [], walk = st.map((s, i) => s[3] ? -1 : i).filter(i => i >= 0);
    st.forEach(s => add(s[0], s[1], s[2] || now));
    (r[5] || []).forEach((t, k) => { const to = st[walk[k + 1]]; if(to) t.forEach(i => add(i, to[1], to[1])); });
  }
  return (TRL_ERA = { sig, clubs: TRL_DATA.clubs, era, pool });
}
/* the loans between where he stands and his next permanent club: notes on the way, never a step */
function trlPassing(M, k){
  const from = M.walk[k], to = k + 1 < M.walk.length ? M.walk[k + 1] : M.stops.length;
  return M.stops.slice(from + 1, to);
}
/* a run over. A new best is a new best only above what's there, and the first run counts as one only if it scored */
function trlRecord(s, level, right){
  s.best = s.best || {}; s.runs = s.runs || {};
  const before = s.best[level] | 0, best = right > before;
  if(best) s.best[level] = right;
  s.runs[level] = (s.runs[level] | 0) + 1;
  return { best, before };
}

/* ---------- the pack ---------- */
function trlLoad(level){
  const get = u => fetch(u).then(r => { if(!r.ok) throw new Error(u); return r.json(); });
  return Promise.all([TRL_DATA.clubs ? TRL_DATA.clubs : get("assets/trail/clubs.json"), TRL_DATA.rows[level] ? TRL_DATA.rows[level] : get("assets/trail/" + level + ".json")])
    .then(([c, r]) => { TRL_DATA.clubs = c; TRL_DATA.rows[level] = r; });
}

/* ---------- the pieces ---------- */
const trlLevelName = l => (TRL_LEVELS.find(x => x[0] === l) || [])[1] || "";
const trlYears = s => s.from + (s.to && s.to !== s.from ? "–" + String(s.to).slice(-2) : !s.to ? "–" : "");
function trlPatch(slug, w){
  const dpr = (typeof devicePixelRatio === "number" && devicePixelRatio) || 1, u = crestURL(slug, "patch", Math.round(w * Math.min(dpr, 3)));
  return u ? '<img src="' + u + '" width="' + w + '" alt="">' : shieldSVG(slug);
}
const trlFlag = cc => cc ? '<img class="trlflag" src="' + ccFlag(cc) + '" alt="" onerror="this.remove()">' : "";
/* THE TRAIL: where he's been, on the gold line; where he stands, bigger; the loans on the way, smaller and dashed; a question mark;
   then a dot for every stop still to come. Too long for the phone, the oldest slide off to the left: you're looking ahead. */
function trlStrip(M, k, fresh){
  const at = M.walk[k], next = k + 1 < M.walk.length ? M.walk[k + 1] : M.stops.length;
  let h = "";
  M.stops.slice(0, next).forEach((s, i) => {
    const now = i === at;
    h += '<span class="trlst' + (s.loan ? " loan" : "") + (now ? " now" : "") + (now && fresh ? " fresh" : "") + '" title="' + esc(s.name) + (s.loan ? ", on loan" : "") + '">' + trlPatch(s.slug, now ? 44 : 24) + '</span>';
  });
  const left = Math.min(8, Math.max(0, M.walk.length - k - 2)), wide = next * 39 + 100 + left * 13 > TRL_STRIP_W;
  return '<div class="trlstrip' + (wide ? " far" : "") + '" aria-hidden="true"><div class="trlrun">' + h + (k + 1 < M.walk.length ? '<span class="trlst next">?</span>' : "") + Array.from({ length: left }, () => '<i></i>').join("") + '</div></div>';
}
/* a loan on the way, in words. Without this line a man who was at Vitesse would look like he was skipped */
function trlPassNote(M, k){
  const list = trlPassing(M, k);
  if(!list.length) return "";
  return '<div class="trlnote"><b>On loan first</b>' + list.map(s => '<span>' + esc(s.name + " " + trlYears(s)) + '</span>').join(", ") + '</div>';
}

/* ---------- the picker ---------- */
function trlPickHTML(){
  const s = trailStore(), any = TRL_LEVELS.some(l => trlBest(s, l[0])), party = trlMode() === "party";
  const card = l => { const best = trlBest(s, l[0]), runs = trlRuns(s, l[0]);
    return '<button class="trllvl ' + l[0] + '" onclick="trlStart(\'' + l[0] + '\')"' + (TRL_BUSY === l[0] ? " disabled" : "") + '><span class="m"><b>' + l[1] + '</b><small>' + esc(TRL_BUSY === l[0] ? "One moment…" : l[2]) + '</small></span>' +
      (party ? '<span class="r go" aria-hidden="true"><b>›</b></span>' : '<span class="r"><b>' + (runs ? best : "–") + '</b><small>Best</small></span>') + '</button>'; };
  const seg = '<div class="cpseg trlmode" role="group" aria-label="How to play">' + [["solo", "On your own"], ["party", "One step each"]].map(([v, t]) =>
    '<button aria-pressed="' + ((party ? "party" : "solo") === v) + '" onclick="trlSetMode(\'' + v + '\')">' + t + '</button>').join("") + '</div>';
  const lead = party ? "Pass the phone and take his next step in turn. Right is a step for you; wrong and you’re out of his trail. Most steps wins."
    : "Follow a player’s career, move by move. Where did he go next? One wrong step ends the run.";
  return b4Page({ title: "Transfer Trail", ctx: party ? "One step each" : any ? "Your best runs" : "Pick a level", back: "trlBack()", cls: "trlpage trl-pick" + (party ? " trl-party" : ""), rules: "trail", body:
    seg + '<p class="trllead">' + lead + '</p>' + (party ? trlPartyHTML() + '<div class="b6hdr">Pick a level to start</div>' : "") + TRL_LEVELS.map(card).join("") });
}
/* ---------- ONE STEP EACH (fix/career, 4 Dec 2026) ----------
   Two to six round one phone, under the names every party game shares (ball4-party). One man at a time, his next step in turn: right
   is a step for you and the phone goes on to the next of you; wrong, the right club shows, you're out of his trail and the next of you
   goes on from there. When everyone's out or his career is done, the next man, started by the next of you. One man each (two each
   with two or three of you); most steps wins, a tie shares the place. Nothing on the screen is anyone's secret, so no cover; whose
   turn it is is in the question and lit in the strip. XP for player 1's own steps only (this phone's account); Together like Letter
   Box, on the party's places. The mode is kept in ball4-trail (mode) */
const TRL_PARTY_MAX = 6;
const trlMode = () => trailStore().mode === "party" ? "party" : "solo";
function trlSetMode(m){ audio(); trlKeepNames(); const s = trailStore(); s.mode = m === "party" ? "party" : "solo"; trailSave(s); render(); }
const trlNames = () => partyNames().slice(0, TRL_PARTY_MAX);
function trlKeepNames(){ try{ for(let i = 0; i < TRL_PARTY_MAX; i++){ const el = document.getElementById("trn" + i); if(el) setPartyName(i, el.value); } }catch(e){} }
function trlCount(n){ trlKeepNames(); setPartyCount(n); }
const trlMenFor = n => n < 4 ? n * 2 : n;
function trlPartyHTML(){
  const names = trlNames(), raw = partyRaw().names || [];
  return '<div class="b6hdr">How many</div><div class="cpseg" role="group" aria-label="How many players">' +
    [2, 3, 4, 5, 6].map(n => '<button aria-pressed="' + (names.length === n) + '" onclick="trlCount(' + n + ')">' + n + '</button>').join("") + '</div>' +
    tgCtlHTML("party") +
    '<div class="partynames trlnames">' + names.map((n, i) => '<input id="trn' + i + '" class="partyname" maxlength="16" autocomplete="off" placeholder="Player ' + (i + 1) + '" aria-label="Player ' + (i + 1) + '" value="' +
      esc(String(raw[i] || "")) + '" oninput="setPartyName(' + i + ',this.value)" onkeydown="if(event.key===&quot;Enter&quot;){event.stopPropagation();this.blur();}">').join("") + '</div>' +
    '<p class="trlnote2">' + trlMenFor(names.length) + ' careers, each of you starting ' + (names.length < 4 ? "two" : "one") + '. Player 1 plays on this phone’s account: only their steps give XP.</p>';
}
/* the strip of players: steps so far, whose turn (lit), who's out of this man */
function trlSeatsHTML(){
  const P = TR.party;
  return '<div class="partyscores trlseats" role="list" aria-label="Steps so far">' + P.names.map((n, i) =>
    '<span role="listitem" class="' + (i === P.turn && !TR.whole ? "on" : "") + (P.out.includes(i) && !TR.whole ? " out" : "") + '"' + (i === P.turn && !TR.whole ? ' aria-current="true"' : "") + '><b>' + esc(n) + '</b>' + P.pts[i] + '</span>').join("") + '</div>';
}
const trlNextSeat = (P, from) => { const n = P.names.length; for(let d = 1; d <= n; d++){ const i = (from + d) % n; if(!P.out.includes(i)) return i; } return from; };

/* ---------- the run ---------- */
function trlRunHTML(){
  const M = TR.M, k = TR.k, shown = TR.shown, here = M.stops[M.walk[k]], nextYear = M.stops[M.walk[k + 1]].from;
  const opt = (o, i) => '<button class="h2opt trlopt' + (shown ? (o.right ? " right" : i === TR.pick ? " wrong" : " dim") : "") + '"' + (shown ? " disabled" : "") + ' onclick="trlAnswer(' + i + ')">' +
    '<span class="p">' + trlPatch(o.slug, 34) + '</span><span class="n">' + esc(o.name) + '</span></button>';
  const P = TR.party, who = P ? '<i class="trlwho">' + esc(P.names[P.turn]) + '</i>, where did he go next?' : "Where did he go next?";
  const ctx = P ? trlLevelName(TR.level) + " · career " + (P.man + 1) + " of " + P.men : trlLevelName(TR.level) + " · " + TR.right + (TR.right === 1 ? " move" : " moves");
  return b4Page({ title: "Transfer Trail", ctx, back: "trlAskLeave()", leave: "trlAskLeave()", cls: "trlpage trl-run qfit" + (P ? " trl-party" : ""), body:
    '<span hidden data-trk="' + trlKey() + '"></span>' + (P ? trlSeatsHTML() : "") +
    '<div class="trlmid"><div class="trlman"><small>Born ' + M.born + trlFlag(M.nat) + '</small><b>' + esc(M.n) + '</b></div>' +
    trlStrip(M, k, TR.fresh) +
    '<div class="trlhere"><small>He’s at</small><b>' + esc(here.name) + '</b><em>' + trlYears(here) + '</em>' + trlFlag(here.cc) + '</div>' +
    trlPassNote(M, k) + '</div>' +
    '<div class="trlq"><b>' + who + '</b>' + (TRL_YEAR[TR.level] ? '<small>' + nextYear + '</small>' : "") + '</div>' +
    '<div class="trlopts' + (TR.opts.length === 3 ? " three" : "") + '">' + TR.opts.map(opt).join("") + '</div>' +
    '<div class="trlsay" role="status">' + esc(TR.say || "") + '</div>' });
}
const trlKey = () => TR.M.q + "-" + TR.k + (TR.shown ? "s" : "q") + (TR.party ? "-" + TR.party.turn : "");
function trlAnswer(i){
  if(!TR || TR.shown || TR.whole) return;
  audio();
  const o = TR.opts[i], ok = !!o.right;
  TR.shown = true; TR.pick = i;
  if(TR.party) return trlPartyAnswer(ok);
  if(ok) TR.right++;
  try{ playAdd(TR, progAnswer({ ok, tier: TRL_TIER[TR.level], topic: "career" })); }catch(e){}
  try{ if(ok) fb.correct(null); else fb.wrong(null); }catch(e){}
  TR.say = ok ? "Right. " + TR.right + (TR.right === 1 ? " move." : " moves.") : "He went to " + TR.opts.find(x => x.right).name + ".";
  try{ a11ySay(TR.say); }catch(e){}
  /* the fun round: the next stop's big patch is fetched now, so on Next its crest and its name land together (for a
     moment the old crest stood over the new club's name while the bigger picture loaded) */
  if(ok) try{ const nx = TR.M.stops[TR.M.walk[TR.k + 1]], dpr = (typeof devicePixelRatio === "number" && devicePixelRatio) || 1, u = nx && crestURL(nx.slug, "patch", Math.round(44 * Math.min(dpr, 3)));
    if(u){ const im = new Image(); im.src = u; } }catch(e){}
  render();
  trlTimer(ok ? trlAdvance : trlFinish, ok ? TRL_RIGHT_MS : TRL_WRONG_MS);
}
function trlTimer(f, ms){ clearTimeout(TRL_TIMER); const run = TR; TRL_TIMER = setTimeout(() => { if(TR === run && run) f(); }, ms); }
/* on to the next stop, or that's the whole career */
function trlAdvance(){
  if(!TR || !TR.shown) return;
  clearTimeout(TRL_TIMER);
  TR.k++; TR.shown = false; TR.pick = null; TR.say = ""; TR.fresh = true;
  if(TR.k >= TR.M.walk.length - 1){
    TR.whole = true; TR.careers++;
    TRL_VIEW = "whole"; render();
    try{ window.scrollTo(0, 0); celebrate(2, { type: "trailWhole" }); }catch(e){}
    return;
  }
  TR.opts = trlOptions(TR.M, TR.k, null, TR.n);
  render();
}
/* THE WHOLE CAREER, seen through: a breath, the road you walked, and the next man at your thumb */
function trlWholeHTML(){
  const M = TR.M;
  if(TR.party){
    const P = TR.party, last = P.man + 1 >= P.men, next = (P.man + 1) % P.names.length, out = TR.gap === "out";
    return b4Page({ title: "Transfer Trail", ctx: trlLevelName(TR.level) + " · career " + (P.man + 1) + " of " + P.men, back: "trlAskLeave()", leave: "trlAskLeave()", cls: "trlpage trl-whole trl-party", body:
      trlSeatsHTML() + b4Q(out ? "Everyone’s out" : "His whole career", esc(M.n) + (out ? ": the rest of his road." : ", to the end of the road.")) + trlRoute(M, out ? M.walk[Math.min(TR.k, M.walk.length - 1)] : null) +
      goOn(b4Btn(last ? "Full time" : "Next career · " + esc(P.names[next]) + " starts", "trlNextMan()", "gold")) });
  }
  return b4Page({ title: "Transfer Trail", ctx: trlLevelName(TR.level) + " · " + TR.right + (TR.right === 1 ? " move" : " moves"), back: "trlAskLeave()", leave: "trlAskLeave()", cls: "trlpage trl-whole", body:
    b4Q("Whole career", esc(M.n) + ", every move right.") + trlRoute(M, null) + goOn(b4Btn("Next player", "trlNextMan()", "gold")) });
}
const trlRoute = (M, fresh) => routeHTML({ n: M.n, c: M.stops.map(s => s.slug), l: M.stops.map((s, i) => s.loan ? i : -1).filter(i => i >= 0) },
  { revealAll: true, fresh, names: Object.fromEntries(M.stops.map(s => [s.slug, s.name])) });
function trlNextMan(){
  if(!TR) return;
  audio();
  if(TR.party){ if(TR.party.man + 1 >= TR.party.men) return trlPartyFinish(); TR.party.man++; }
  trlMeet();
  TRL_VIEW = "run"; render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
/* the next man: from the pack, past the seen list, on it at once */
function trlMeet(){
  const s = trailStore(), rows = TRL_DATA.rows[TR.level], r = trlDeal(rows, s, TR.level);
  trlMark(s, TR.level, r[0], rows.length); trailSave(s);
  const M = trlMan(r, TRL_DATA.clubs);
  Object.assign(TR, { M, k: 0, shown: false, pick: null, say: "", fresh: false, whole: false, gap: null, opts: trlOptions(M, 0, null, TR.n) });
  if(TR.party){ TR.party.out = []; TR.party.turn = TR.party.man % TR.party.names.length; }
}
/* a level picked: the pack first, then the run */
function trlStart(level){
  audio();
  if(TRL_BUSY) return;
  if(!TRL_DATA.clubs || !TRL_DATA.rows[level]){
    TRL_BUSY = level; render();
    return trlLoad(level).then(() => { TRL_BUSY = null; if(TRL_VIEW === "pick") trlStart(level); },
      () => { TRL_BUSY = null; render(); toast("That didn’t load. Try again in a moment.", true); });
  }
  try{ wakeLock(); }catch(e){}
  TR = { level, right: 0, careers: 0, n: TRL_N[level] || 4 };
  if(trlMode() === "party"){
    trlKeepNames();
    const names = trlNames();
    TR.party = { names, pts: names.map(() => 0), out: [], turn: 0, man: 0, men: trlMenFor(names.length), log: [] };
    try{ TR.tg = tgTake("party", names); }catch(e){ TR.tg = null; }   // Together: play for a league
  }
  TRD = null;
  trlMeet();
  TRL_VIEW = "run"; render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function trlFinish(){
  if(!TR) return;
  clearTimeout(TRL_TIMER);
  const { level, right, careers, M, k } = TR, s = trailStore(), R = trlRecord(s, level, right);
  trailSave(s);
  /* Your games (index.html, playLog): the run, once something was answered */
  if(TR.xn) try{ playLog({ game: "trail", xp: TR.xp, score: right, label: trlLevelName(level) + " · " + right + (right === 1 ? " move" : " moves") }); }catch(e){}
  try{ progSave(progLoad()); }catch(e){}
  try{ tlmEvent("trail_done", { level, right, careers }); }catch(e){}
  TRD = { level, right, careers, M, fell: TR.whole ? null : M.walk[k + 1], best: R.best, before: R.before, xp: TR.xp | 0 };
  /* the fun round: into full time through the wipe (it was a ghosting crossfade, the old question behind the new page) */
  if(typeof soloWipe === "function") soloWipe(() => { TR = null; TRL_VIEW = "done"; });
  else { TR = null; TRL_VIEW = "done"; render(); try{ window.scrollTo(0, 0); }catch(e){} }
  if(R.best && right >= 5) try{ celebrate(3, { type: "trailBest", n: 60 }); ching(); }catch(e){}
}
function trlAskLeave(){
  audio();
  if(TR && TR.shown) return;   // the answer is landing: a moment, and it's the next question or the end card
  if(TR && TR.party){
    sheet('<h2>Leave the game?</h2><p>It ends here, and the table shows the steps so far.</p>' +
      '<button class="b4btn gold" onclick="closeSheet()">Keep going</button><button class="b4btn quiet" onclick="trlLeave()">Leave</button>');
    return;
  }
  sheet('<h2>Leave the run?</h2><p>' + (TR && TR.right ? "Your " + TR.right + (TR.right === 1 ? " move counts." : " moves count.") : "Nothing on the board yet.") + '</p>' +
    '<button class="b4btn gold" onclick="closeSheet()">Keep going</button><button class="b4btn quiet" onclick="trlLeave()">Leave</button>');
}
function trlLeave(){ audio(); closeSheet(); if(TR){ if(TR.party) return trlPartyFinish(); TR.whole = true; trlFinish(); } }
/* ---------- one step each: a step taken, the next of you, the next man, full time ---------- */
function trlPartyAnswer(ok){
  const P = TR.party, who = P.turn, nm = P.names[who];
  if(ok) P.pts[who]++; else if(!P.out.includes(who)) P.out.push(who);
  if(who === 0) try{ playAdd(TR, progAnswer({ ok, tier: TRL_TIER[TR.level], topic: "career" })); }catch(e){}
  try{ if(ok) fb.correct(null); else fb.wrong(null); }catch(e){}
  TR.say = ok ? "Right. " + nm + " has " + P.pts[who] + (P.pts[who] === 1 ? " step." : " steps.") : "He went to " + TR.opts.find(x => x.right).name + ". " + nm + " is out of his trail.";
  try{ a11ySay(TR.say); }catch(e){}
  render();
  trlTimer(trlPartyNext, ok ? TRL_TURN_MS : TRL_WRONG_MS);
}
function trlPartyNext(){
  if(!TR || !TR.party || !TR.shown) return;
  clearTimeout(TRL_TIMER);
  const P = TR.party, end = TR.k + 1 >= TR.M.walk.length - 1, all = P.out.length >= P.names.length;
  TR.k++; TR.shown = false; TR.pick = null; TR.say = ""; TR.fresh = true;
  if(end || all){
    P.log.push({ n: TR.M.n, out: all && !end });
    TR.whole = true; TR.gap = all && !end ? "out" : "whole"; TR.careers++;
    TRL_VIEW = "whole"; render();
    try{ window.scrollTo(0, 0); }catch(e){}
    return;
  }
  P.turn = trlNextSeat(P, P.turn);
  TR.opts = trlOptions(TR.M, TR.k, null, TR.n);
  try{ a11ySay(P.names[P.turn] + "’s turn"); }catch(e){}
  render();
}
function trlPartyFinish(){
  if(!TR || !TR.party) return;
  clearTimeout(TRL_TIMER);
  const P = TR.party, level = TR.level, sc = P.pts, top = Math.max(...sc), tops = sc.filter(x => x === top).length;
  const res = sc[0] === top ? (tops > 1 ? "D" : "W") : "L";
  if(TR.xn) try{ playLog({ game: "trail", xp: TR.xp, score: sc[0], result: res, label: "One step each · " + trlLevelName(level) + " · " + sc[0] + (sc[0] === 1 ? " step" : " steps") }); }catch(e){}
  try{ progSave(progLoad()); }catch(e){}
  try{ tgSend(TR, "trail", sc.slice()); }catch(e){}   // Together: the steps, for a league
  TRD = { level, party: { names: P.names.slice(), pts: sc.slice(), men: P.men, played: P.log.length }, M: TR.M, xp: TR.xp | 0 };
  TR = null; TRL_VIEW = "done";
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
  if(top > 0) try{ celebrate(3, { type: "matchWon" }); }catch(e){}
}

/* ---------- the end card ---------- */
/* "+N XP" for the run's answers, the app's one line (index.html, xpLineHTML; the fix round's sweep): with friends, only the
   first player's, the phone's owner */
const trlXpLine = (xp, who) => typeof xpLineHTML === "function" ? xpLineHTML(xp, who) : "";
function trlDoneHTML(){
  const D = TRD, s = trailStore(), best = trlBest(s, D.level), lvl = trlLevelName(D.level);
  if(D.party) return trlPartyDoneHTML();
  const sub = D.fell == null ? "You stopped there." : "He went to " + D.M.stops[D.fell].name + ".";
  return b4Page({ title: "Transfer Trail", ctx: lvl, back: "trlBack()", cls: "trlpage trl-done", body:
    '<div class="trlscore"><span><b>' + D.right + '</b>' + (D.right === 1 ? "move" : "moves") + '</span><span><b>' + D.careers + '</b>' + (D.careers === 1 ? "whole career" : "whole careers") + '</span>' + (D.best ? '<span class="g nb"><b>New</b>best</span>' : '<span class="g"><b>' + best + '</b>best</span>') + '</div>' +
    trlXpLine(D.xp) + trlBestsHTML(s, D.level) + b4Q(esc(D.M.n), esc(sub)) + trlRoute(D.M, D.fell) +
    '<div class="trlacts">' + b4Btn("Go again", "trlStart('" + D.level + "')", "gold") + b4Btn("Share", "trlShare()", "dark") + '</div>' +
    '<div class="trlacts">' + b4Btn("Change level", "trlBack()", "quiet") + b4Btn("Home", "trlClose()", "quiet") + '</div>' });
}
/* every level's best run, the one just played marked */
function trlBestsHTML(s, cur){
  return '<div class="trlbests" aria-label="Your best runs"><small>Best runs</small>' + TRL_LEVELS.map(l => { const r = trlRuns(s, l[0]);
    return '<span' + (l[0] === cur ? ' class="on"' : "") + '>' + l[1] + ' <b>' + (r ? trlBest(s, l[0]) : "–") + '</b></span>'; }).join("") + '</div>';
}
/* FULL TIME, ONE STEP EACH: Letter Box's way. The winner or All square, the table (a tie shares its place), Play again with the same
   players and level, Share, Change level, Home */
function trlPartyDoneHTML(){
  const D = TRD, P = D.party, sc = P.pts, top = Math.max(...sc), tops = sc.map((x, i) => x === top ? i : -1).filter(i => i >= 0);
  const places = sc.map(x => 1 + sc.filter(y => y > x).length), order = sc.map((_, i) => i).sort((a, b) => sc[b] - sc[a] || a - b);
  const steps = n => n + (n === 1 ? " step" : " steps");
  const head = tops.length > 1 ? "All square" : esc(P.names[tops[0]]) + " wins";
  const sub = tops.length > 1 ? lbAnd(tops.map(i => esc(P.names[i]))) + " share it on " + steps(top) + "." : "With " + steps(top) + " over " + P.played + (P.played === 1 ? " career." : " careers.");
  const table = stdHTML({ label: "Full time", head: "Player", rank: true, crest: false, fit: true, cls: "trlft",
    cols: [{ k: "s", h: "Steps", b: true, a: "steps" }],
    rows: order.map(i => ({ pos: places[i], tie: places.filter(x => x === places[i]).length > 1, name: esc(P.names[i]), vals: { s: sc[i] }, me: i === 0 })) });
  return b4Page({ title: "Transfer Trail", ctx: "Full time · One step each · " + trlLevelName(D.level), back: "trlBack()", cls: "trlpage trl-done trl-party", body:
    b4Q(head, sub) + (trlXpLine(D.xp, P.names[0]) || '<p class="trlnote2">Only player 1 earns XP on this phone, for their own steps.</p>') + table +
    '<div class="trlacts">' + b4Btn("Play again", "trlStart('" + D.level + "')", "gold") + b4Btn("Share", "trlShare()", "dark") + '</div>' +
    '<div class="trlacts">' + b4Btn("Change level", "trlBack()", "quiet") + b4Btn("Home", "trlClose()", "quiet") + '</div>' });
}

/* ---------- the share ---------- */
function trlShareText(D){
  if(D.party) return "BALL · Transfer Trail, one step each, " + trlLevelName(D.level) + "\n" + D.party.names.map((n, i) => n + " " + D.party.pts[i]).join(", ") +
    "\nOne step each, wrong and you're out of his trail. Who knows the moves?\nballquiz.app";
  return "BALL · Transfer Trail, " + trlLevelName(D.level) + "\n" + D.right + (D.right === 1 ? " move" : " moves") + " right" + (D.careers ? ", " + D.careers + (D.careers === 1 ? " whole career" : " whole careers") : "") +
    "\nOne wrong step and the run is over. How far can you follow?\nballquiz.app";
}
function trlShare(){
  audio();
  if(!TRD) return;
  try{ tlmEvent("share", { what: "trail" }); }catch(e){}
  const text = trlShareText(TRD);
  try{ if(navigator.share) return navigator.share({ title: "BALL", text }).catch(() => {}); }catch(e){}
  try{ navigator.clipboard.writeText(text).then(() => toast("Copied. Send it on."), () => toast("Could not copy", true)); }catch(e){ toast("Could not copy", true); }
}

/* ---------- getting about ---------- */
function trlClose(){
  clearTimeout(TRL_TIMER);
  TRL_VIEW = null; TR = null; TRD = null;
  render();
  try{ feelScrollBack("home"); }catch(e){}
}
function trlBack(){
  audio();
  if(TRL_VIEW === "done"){ TRD = null; TRL_VIEW = "pick"; render(); return; }
  trlClose();
}

/* ---------- the screen ---------- */
function trlRender(st){
  /* something landing while a question is up calls render(): the question stays where it is */
  if(TRL_VIEW === "run" && TR && TR.opts){ try{ if(st.querySelector("[data-trk='" + trlKey() + "']")){ b6Paper(true); return; } }catch(e){} }
  if((TRL_VIEW === "run" || TRL_VIEW === "whole") && !TR) TRL_VIEW = "pick";
  if(TRL_VIEW === "done" && !TRD) TRL_VIEW = "pick";
  st.innerHTML = TRL_VIEW === "run" ? trlRunHTML() : TRL_VIEW === "whole" ? trlWholeHTML() : TRL_VIEW === "done" ? trlDoneHTML() : trlPickHTML();
  if(TR) TR.fresh = false;
}

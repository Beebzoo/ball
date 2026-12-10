/* BALL 4 · PUB NIGHT: the game (_plans/games-round.md, round 3). The phone is the quizmaster's card.

   The host reads a question out, gives the room as long as the room needs, and scores the night one of two ways, chosen at the set-up
   (fix round, 4 Dec 2026; _plans/fix-groups.md):
     - TICK AS YOU GO ("tick"): Show answer, read the answer and the fact that comes with it, tap the teams that got it. The app keeps the
       table; nobody swaps papers.
     - ANSWERS AT THE END ("end"): the classic paper quiz. The phone shows only the questions; the teams write their answers down. At the end
       of each round the host reads the answers out, the teams swap papers and mark each other's, and the host puts in each team's score.
   Everyone else plays with a pen and a beer mat. Rounds have themes. A tie at the top ends on a tie-breaker: one number question, closest
   wins. No clock unless the host asks for one, no XP, no gate. Loaded by index.html (pubNeed) on the first open; the door, the store's load
   and save and the shelf's line are there. A plain script with plain globals, like trail.js.

   THE SHAPE
     - assets/pub/rounds.json comes from _tools/build-pub.js: only rows with a fact, only rows that work read aloud, grouped into themes.
       A row is [id, q, a, fact, tier 0-4, source or -1]; a theme's rows are places in the list.
     - ball4-pub (pubStore, always read fresh): {v, night, used: [row ids, oldest first], last: [theme ids], names, cfg}. It stays on this phone
       (SYNC_NEVER says why).
     - PB is the night and it is saved on every step, so a reload or a call coming in loses nothing. It carries its own copy of the rows, so a new
       pack can't move a question from under a night in progress. PUB_VIEW (setup | resume | break | play | tie | final) goes with it.
       N.mode is "tick" or "end"; N.got[round][question] is a bit per team (tick), N.sc[round][team] a round's score as put in (end).
       A night saved before the fix round has no mode: "paper" with no teams plays as "end" with nothing to score, the rest as "tick".
     - The rules are plain functions of the pack, the store and the night (pbChoose, pbDealRound, pbBuild, pbBoard...), so _tests/pub-test.js
       can run them.
     - A question goes on the used list once it has been read out for good: when its answer is shown (tick), or when the host moves past it
       (end). A night given up in round one spends only what was read.
     - One event once a night: two rows about the 1994 World Cup final are one too many (pbEvents, held in the deal's ctx.events).
     - The look is a big dark card on the paper, so the type holds up at arm's length in a dim pub. A game under way stays Classic (themeInScope). */

const PB_ROUNDS = [3, 4, 5, 6], PB_PER = [5, 8, 10], PB_TEAMS = [2, 3, 4, 5, 6, 7, 8];
const PB_LEVELS = [["regulars", "Regulars", "Something for everyone at the table."], ["mixed", "Mixed", "Every round starts kind and ends hard."], ["anoraks", "Anoraks", "For the ones who bring their own reference books."]];
/* how the night is scored: one model, the host's choice */
const PB_MODES = [["tick", "Tick as you go", "After each answer, tap the teams that got it. The app keeps the table."],
  ["end", "Answers at the end", "Teams write their answers down. At the end of each round you read the answers out, they swap papers and mark, and you put in each team’s score."]];
/* the tier of each question of a round, 0 Easy to 4 BALL, and the tiers a level may use */
const PB_PLAN = { regulars: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1], mixed: [0, 1, 2, 1, 3, 2, 0, 4, 1, 2], anoraks: [2, 3, 4, 2, 3, 4, 2, 3, 4, 2] };
const PB_KEEP = { regulars: [0, 1], mixed: [0, 1, 2, 3, 4], anoraks: [2, 3, 4] };
const PB_USED_CAP = 1500;   // a thousand and a half questions: about a year of weekly nights
const PB_NAMES = ["The Offside Trap", "Real Ale Madrid", "Pint Germain", "Bier Leverkusen", "Schalke and Awe", "Expected Ales", "Aston Vanilla", "Inter Milanese"];
const PB_GROUPS = [["leagues", "Leagues"], ["cups", "Cups and tournaments"], ["topics", "Topics"], ["decades", "Decades"]];
const PB_CLOCK_S = 30;
const PB_KEEP_FINAL_MS = 12 * 36e5;   // the podium outlives a reload, not the week

let PB = null, PBS = null, PBK = null, PBK_BUSY = false, PB_TICK = null, PB_LEFT = 0, PB_POP = -1, PB_AGAIN = false, PB_TAP = 0, PB_SETTLE = 350;
/* THE FUN ROUND (10 Dec 2026, assets/fx through index.html's fxk): what the next draw should play once (pbFx): the answer's reveal, a team
   ticked on (its ×2 when it holds the joker), the round's table counting up, and the podium. PB_FX_TBL is the table last counted */
let PB_FX = null, PB_FX_TBL = "";

/* ---------- the rules ---------- */
const pbNorm = a => String(a).toLowerCase().replace(/^(the|a|an)\s+/, "").replace(/[^a-z0-9à-ÿ]+/g, " ").trim();
/* words only, no accents, no apostrophes: "Cup Winners' Cup", "DFB-Pokal" and "Liège" as plain words */
const pbPlain = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
function pbShuffle(a, rnd){
  rnd = rnd || Math.random;
  const o = a.slice();
  for(let i = o.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}
/* ONE EVENT ONCE A NIGHT. An event is a year (a season by its first year) next to the competition it names: "the 1994 World Cup final
   shootout" is 1994|world cup, and so is Baresi's knee before that final. "By the end of 2025-26" only dates a question, so it's left out */
const PB_MONTH = "(?:January|February|March|April|May|June|July|August|September|October|November|December)";
const PB_DATING = new RegExp("\\b(?:by|as of|up to|until|since)(?: the (?:end|start) of)?(?: " + PB_MONTH + ")? \\d{4}(?:[-\u2013/]\\d{2,4})?", "gi");
const PB_SEASON = /\b((?:18|19|20)\d\d)[-\u2013/](?:\d\d\d\d|\d\d)\b/g;
const PB_COMPS = [["club world cup"], ["world cup"], ["euro", "euros", "european championship"], ["champions league", "european cup"], ["cup winners cup"],
  ["uefa cup", "europa league"], ["conference league"], ["fa cup"], ["league cup", "carabao cup"], ["knvb cup", "knvb beker"], ["dfb pokal"], ["copa del rey"],
  ["coppa italia"], ["coupe de france"], ["scottish cup"], ["belgian cup"], ["copa libertadores"], ["copa america"], ["africa cup of nations"],
  ["super cup", "supercoppa", "supercopa", "supercup", "community shield", "charity shield", "johan cruijff schaal", "johan cruijff shield", "trophee des champions"],
  ["olympics", "olympic games"], ["nations league"], ["gold cup"], ["asian cup"], ["intercontinental cup"],
  ["eredivisie"], ["premier league"], ["bundesliga"], ["la liga"], ["serie a"], ["ligue 1"], ["first division"]];
const PB_COMP_OF = {}; PB_COMPS.forEach(g => g.forEach(n => { PB_COMP_OF[n] = g[0]; }));
const PB_COMP_RE = new RegExp("\\b(" + Object.keys(PB_COMP_OF).sort((a, b) => b.length - a.length).join("|") + ")\\b", "g");
const PB_EV = new Map();
function pbEvents(q){
  const k = String(q);
  if(PB_EV.has(k)) return PB_EV.get(k);
  const s = pbPlain(k.replace(PB_DATING, " ").replace(PB_SEASON, "$1"));
  const years = [], comps = [], out = new Set();
  let m;
  const yre = /\b(18[6-9]\d|19\d\d|20[0-3]\d)\b/g;
  while((m = yre.exec(s))) years.push({ at: m.index, y: m[1] });
  PB_COMP_RE.lastIndex = 0;
  while((m = PB_COMP_RE.exec(s))) comps.push({ at: m.index, end: m.index + m[0].length, c: PB_COMP_OF[m[1]] });
  for(const c of comps){
    let best = null, gap = 26;
    for(const y of years){ const d = y.at > c.at ? y.at - c.end : c.at - (y.at + 4); if(d >= 0 && d < gap){ gap = d; best = y; } }
    if(best) out.add(best.y + "|" + c.c);
  }
  const list = [...out];
  if(PB_EV.size > 20000) PB_EV.clear();
  PB_EV.set(k, list);
  return list;
}
/* the card's tag says where a row comes from, unless the question already says it ("...against Brazil?" needs no Brazil tag) */
const pbNamed = (q, label) => !!label && (" " + pbPlain(q) + " ").includes(" " + pbPlain(label) + " ");
/* a theme by id: one of the pack's, the Surprise round (the whole pack), or a club's ("club:ajax") */
function pbTheme(pack, id, clubName){
  if(/^club:/.test(id)){
    const k = id.slice(5), list = pack.clubs[k] || [];
    return { id, name: clubName || k, line: "No conferring with the home end.", rows: list.map(i => pack.rows[i]) };
  }
  const t = pack.themes.find(x => x.id === id);
  if(!t) return null;
  return { id, name: t.name, line: t.line, tag: t.tag, rows: t.all ? pack.rows : t.rows.map(i => pack.rows[i]) };
}
/* the themes of a night: what the host picked in the order they were picked, the rest a surprise, walking the groups so a night
   is never four decades. Last night's themes wait a night while there are others. All surprises, four rounds or more: the last is the Surprise round */
function pbChoose(themes, n, picked, last, rnd){
  rnd = rnd || Math.random;
  const out = (picked || []).slice(0, n), open = themes.filter(t => !t.all), before = last || [];
  const finale = !out.length && n >= 4 && themes.some(t => t.all);
  const want = finale ? n - 1 : n, groups = pbShuffle(PB_GROUPS.map(g => g[0]), rnd);
  for(let g = 0; out.length < want; g++){
    const free = t => !out.includes(t.id), fresh = t => free(t) && !before.includes(t.id);
    let pool = open.filter(t => t.g === groups[g % groups.length] && fresh(t));
    if(!pool.length) pool = open.filter(fresh);
    if(!pool.length) pool = open.filter(free);
    if(!pool.length) break;
    out.push(pool[Math.floor(rnd() * pool.length)].id);
  }
  if(finale) out.push(themes.find(t => t.all).id);
  return out;
}
/* A ROUND, DEALT. Each question has a tier to find. Best is a row nobody here has heard, at that tier or near it, with an answer not in the
   round yet and, in a theme that mixes sources, no more than a third of the round from one league. When a theme runs out it gives up
   the tidiness first, then reaches for the questions used longest ago, and only then steps outside the level. An event already asked tonight
   stays out of every pass but the very last. Hardest last. */
function pbDealRound(rows, plan, level, ctx, tag, rnd){
  rnd = rnd || Math.random;
  if(!ctx.events) ctx.events = new Set();
  const keep = PB_KEEP[level], out = [], ans = new Set(), srcs = {}, cap = tag ? Math.ceil(plan.length / Math.min(3, new Set(rows.map(r => r[5])).size)) : Infinity;
  const near = t => [0, 1, 2, 3, 4].sort((a, b) => Math.abs(a - t) - Math.abs(b - t) || a - b);
  const tidy = r => !ans.has(pbNorm(r[2])) && (srcs[r[5]] | 0) < cap;
  const clash = r => pbEvents(r[1]).some(k => ctx.events.has(k));
  const usedAt = r => ctx.used.has(r[0]) ? ctx.used.get(r[0]) : -1;
  const PASSES = [[1, 1, 1], [1, 0, 1], [0, 1, 1], [0, 0, 1], [1, 0, 0], [0, 0, 0]];   // fresh, tidy, inside the level
  for(const t of plan){
    let row = null;
    for(let p = 0; p < PASSES.length && !row; p++){
      const [fresh, neat, inside] = PASSES[p], once = p < PASSES.length - 1;
      for(const k of near(t)){
        if(inside && !keep.includes(k)) continue;
        const c = rows.filter(r => r[4] === k && !ctx.night.has(r[0]) && !(fresh && ctx.used.has(r[0])) && (!neat || tidy(r)) && !(once && clash(r)));
        if(!c.length) continue;
        row = fresh ? c[Math.floor(rnd() * c.length)] : c.reduce((a, b) => usedAt(b) < usedAt(a) ? b : a);
        break;
      }
    }
    if(!row) break;
    ctx.night.add(row[0]); ans.add(pbNorm(row[2])); srcs[row[5]] = (srcs[row[5]] | 0) + 1;
    pbEvents(row[1]).forEach(k => ctx.events.add(k));
    out.push(row);
  }
  return out.sort((a, b) => a[4] - b[4]);
}
/* the scoring model of a set-up or a night: "tick" or "end". A night or a set-up from before there was a choice: on paper is "end" */
const pbModeOf = c => !c ? "tick" : c.mode === "end" || c.mode === "tick" ? c.mode : c.paper === true ? "end" : "tick";
const pbEnd = N => pbModeOf(N) === "end";
/* a night from the host's choices. cfg: {rounds, per, level, pick, themes, mode, n, names} */
function pbBuild(pack, cfg, store, rnd, clubName){
  rnd = rnd || Math.random;
  const ids = pbChoose(pack.themes, cfg.rounds, cfg.pick ? cfg.themes : [], store.last, rnd);
  const ctx = { night: new Set(), used: new Map((store.used || []).map((id, i) => [id, i])), events: new Set() };
  const plan = PB_PLAN[cfg.level].slice(0, cfg.per);
  const rounds = ids.map(id => {
    const T = pbTheme(pack, id, clubName);
    const rows = pbDealRound(T.rows, plan, cfg.level, ctx, T.tag, rnd);
    return { t: id, name: T.name, line: T.line, rows: rows.map(r => { const src = T.tag && r[5] >= 0 ? pack.src[r[5]] : ""; return [r[0], r[1], r[2], r[3], r[4], src && !pbNamed(r[1], src) ? src : ""]; }) };
  });
  const n = Math.max(2, Math.min(8, cfg.n | 0 || 4));
  const teams = Array.from({ length: n }, (_, i) => ({ n: pbTeamName(cfg.names, i), j: -1 }));
  return { rounds, mode: pbModeOf(cfg), paper: false, level: cfg.level, teams, got: rounds.map(R => R.rows.map(() => 0)), sc: rounds.map(() => teams.map(() => null)),
    r: 0, q: 0, shown: false, asked: false, view: "break", at: Date.now(), t0: Date.now() };
}
const pbTeamName = (names, i) => String((names || [])[i] || "").trim() || PB_NAMES[i % PB_NAMES.length];
/* on the used list as it's read out for good, newest last, capped */
function pbUse(s, id, cap){
  const list = (s.used || []).filter(x => x !== id);
  list.push(id);
  s.used = list.slice(Math.max(0, list.length - (cap || PB_USED_CAP)));
}
/* a tap on a team: got it, or a mis-tap taken back */
function pbToggle(N, r, q, t){ N.got[r][q] ^= (1 << t); return !!(N.got[r][q] & (1 << t)); }
/* a team's joker: on this round, off again, or already spent on an earlier one */
function pbJokerSet(N, r, t){
  const T = N.teams[t];
  if(T.j >= 0 && T.j < r) return false;
  T.j = T.j === r ? -1 : r;
  return T.j === r;
}
/* a round's score as put in at the end of the round (end), 0 to the round's questions */
function pbScoreSet(N, r, t, v){
  if(!N.sc) N.sc = N.rounds.map(() => N.teams.map(() => null));
  while(N.sc.length <= r) N.sc.push(N.teams.map(() => null));
  const most = N.rounds[r] ? N.rounds[r].rows.length : 0;
  N.sc[r][t] = Math.max(0, Math.min(most, v | 0));
  return N.sc[r][t];
}
const pbRaw = (N, r, t) => pbEnd(N) ? Math.max(0, ((N.sc && N.sc[r]) || [])[t] | 0) : N.got[r].filter(m => m & (1 << t)).length;
const pbRoundPts = (N, r, t) => pbRaw(N, r, t) * (N.teams[t].j === r ? 2 : 1);
/* the table after `upto` rounds. The most a team can have counts its own joker, so "of 40" never reads 44 of 40. At the end of the night a
   tie at the top that went to the tie-breaker puts its winner first and the others it beat second (raw: leave the tie-breaker out) */
function pbBoard(N, upto, raw){
  const n = upto == null ? N.rounds.length : upto;
  const rows = N.teams.map((T, t) => {
    let pts = 0, max = 0;
    for(let r = 0; r < n; r++){ pts += pbRoundPts(N, r, t); max += N.rounds[r].rows.length * (T.j === r ? 2 : 1); }
    return { t, n: T.n, pts, max, j: T.j };
  }).sort((a, b) => b.pts - a.pts || a.t - b.t);
  rows.forEach((x, i) => { x.rank = i && rows[i - 1].pts === x.pts ? rows[i - 1].rank : i + 1; });
  const w = N.tb && N.tb.w;
  if(!raw && n >= N.rounds.length && w != null && w >= 0){
    const top = rows.filter(x => x.rank === 1);
    if(top.length > 1 && top.some(x => x.t === w)){
      top.forEach(x => { x.rank = x.t === w ? 1 : 2; x.tb = x.t === w; });
      rows.sort((a, b) => a.rank - b.rank || b.pts - a.pts || a.t - b.t);
    }
  }
  return rows;
}
const pbQuestions = N => N.rounds.reduce((a, R) => a + R.rows.length, 0);
const pbMinutes = (rounds, per) => Math.round((rounds * per * 1.25 + rounds * 2) / 5) * 5;
const pbPlural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
const pbList = names => names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0] || "";
/* "That's the Eredivisie round done", "the Nineties", "the Surprise round", "the Ajax round" */
const pbDoneLine = R => "That’s the " + String(R.name).replace(/^the /i, "").replace(/ round$/i, "") + " round done.";
/* the night, cut where it stands: an early finish still has a winner */
function pbCut(N){
  const asked = N.view === "play" ? N.q + (N.shown ? 1 : 0) : 0, n = N.r + (asked ? 1 : 0);
  N.rounds = N.rounds.slice(0, n); N.got = N.got.slice(0, n); if(N.sc) N.sc = N.sc.slice(0, n);
  if(asked){ N.rounds[n - 1] = Object.assign({}, N.rounds[n - 1], { rows: N.rounds[n - 1].rows.slice(0, asked) }); N.got[n - 1] = N.got[n - 1].slice(0, asked);
    if(N.sc && N.sc[n - 1]) N.sc[n - 1] = N.sc[n - 1].map(v => v == null ? v : Math.min(v, asked)); }
  N.r = n; N.q = 0; N.shown = false;
  return n;
}
function pbShareText(N){
  let line;
  if(!N.teams.length) line = pbPlural(N.rounds.length, "round") + ", " + pbPlural(pbQuestions(N), "question") + ", one quizmaster";
  else {
    const B = pbBoard(N), top = B.filter(x => x.rank === 1);
    line = top.length > 1 ? pbList(top.map(x => x.n)) + " tied on " + top[0].pts : top[0].tb ? top[0].n + " won on the tie-breaker with " + top[0].pts : top[0].n + " won with " + top[0].pts + " of " + top[0].max;
  }
  return "BALL · Pub Night: " + line + "\nYou read, they shout. Who’s hosting next week?\nballquiz.app";
}

/* ---------- the tie-breaker: one number, closest wins ---------- */
const PB_NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50 };
/* the number an answer is, or null: "13", "About 30,000", "Six", "112 goals" */
function pbNum(a){
  const s = String(a).trim().toLowerCase().replace(/(\d),(\d{3})/g, "$1$2");
  const m = /^(?:about |around |over |more than |exactly )?(\d+(?:\.\d+)?|[a-z]+)(?: [a-z]+)?$/.exec(s);
  if(!m) return null;
  const v = /^\d/.test(m[1]) ? +m[1] : PB_NUMW[m[1]];
  return Number.isFinite(v) ? v : null;
}
/* a question for the tie: a number, not one of tonight's rows or events; "How many..." before a year, one nobody here has heard before one they have */
function pbTieRow(N, not, rnd){
  rnd = rnd || Math.random;
  const pack = PBK;
  if(!pack || !pack.rows) return null;
  const night = new Set(N.rounds.flatMap(R => R.rows.map(r => r[0])).concat(not || []));
  const evs = new Set(N.rounds.flatMap(R => R.rows.flatMap(r => pbEvents(r[1]))));
  let used = new Set(); try{ used = new Set(pubStore().used || []); }catch(e){}
  const c = pack.rows.filter(r => !night.has(r[0]) && pbNum(r[2]) != null && !pbEvents(r[1]).some(k => evs.has(k)));
  if(!c.length) return null;
  const year = r => /^\d{4}$/.test(String(r[2]).trim()) && pbNum(r[2]) > 1850 && pbNum(r[2]) < 2040;
  const worth = r => (/^how many\b/i.test(r[1]) ? 4 : 0) + (year(r) ? 0 : 2) + (used.has(r[0]) ? 0 : 1);
  const best = Math.max(...c.map(worth)), top = c.filter(r => worth(r) === best), r = top[Math.floor(rnd() * top.length)];
  return [r[0], r[1], r[2], r[3], r[4], ""];
}
/* after the last round: a tie at the top goes to the tie-breaker first. A night carried on after a reload may not have the pack yet */
function pbToFinal(){
  const N = PB;
  if(!N) return;
  if(N.teams.length){
    const top = pbBoard(N, null, true).filter(x => x.rank === 1 && x.pts > 0);   // level on nothing is no contest
    if(top.length > 1 && !PBK && !N.tb) return pbLoad().then(() => { if(PB === N) pbToFinal(); }, () => { if(PB === N) pbFinal(); });
    if(top.length < 2) N.tb = null;   // a score put right after a tie-breaker: no tie any more
    if(top.length > 1){
      if(N.tb && N.tb.w >= 0 && top.some(x => x.t === N.tb.w)) return pbFinal();
      if(!N.tb){ const row = pbTieRow(N); if(row) N.tb = { row, shown: false, w: -1, seen: [row[0]] }; }
      else N.tb.w = -1;
      if(N.tb){ N.r = N.rounds.length; return pbTo("tie"); }
    }
  }
  pbFinal();
}
function pbTieShow(){
  audio();
  const N = PB;
  if(!N || !N.tb || N.tb.shown || !pbSettled()) return;
  pbClockStop();
  N.tb.shown = true;
  const s = pubStore(); pbUse(s, N.tb.row[0]); s.night = N; pubSave(s);
  try{ haptic("select"); a11ySay(N.tb.row[2] + ". " + N.tb.row[3]); }catch(e){}
  render();
}
function pbTiePick(t){
  audio();
  const N = PB;
  if(!N || !N.tb || !N.tb.shown) return;
  N.tb.w = N.tb.w === t ? -1 : t;
  PB_POP = t;
  try{ haptic("select"); }catch(e){}
  pbKeep(); render();
}
/* still level, or a number nobody could get near: another one */
function pbTieAgain(){
  audio();
  const N = PB;
  if(!N || !N.tb) return;
  if(!PBK) return pbLoad().then(() => { if(PB === N) pbTieAgain(); }, () => toast("That didn’t load. Try again in a moment.", true));
  const row = pbTieRow(N, N.tb.seen);
  if(!row) return toast("That’s every number question we have. Call it with a coin.");
  N.tb = { row, shown: false, w: -1, seen: N.tb.seen.concat(row[0]) };
  pbClockStop(); PB_POP = -1;
  pbKeep(); render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function pbTieHTML(){
  const N = PB, T = N.tb, row = T.row, top = pbBoard(N, null, true).filter(x => x.rank === 1);
  const who = x => { const on = T.w === x.t;
    return '<button class="pbteam' + (on ? " on" : "") + (x.t === PB_POP ? " pop" : "") + '" aria-pressed="' + on + '" onclick="pbTiePick(' + x.t + ')"><span>' + esc(x.n) + '</span><i>' + (on ? "Closest" : "") + '</i></button>'; };
  const card = !T.shown
    ? '<div class="pbcard ask"><div class="pbq' + pbFit(row[1], 62, 92) + '">' + esc(row[1]) + '</div></div><div id="pbclock" class="pbclock" hidden></div>' +
      '<div class="pbacts">' + b4Btn("Show answer", "pbTieShow()", "gold") + '<button id="pbclockgo" class="pbquiet" onclick="pbClock()">Give them ' + PB_CLOCK_S + ' seconds</button></div>'
    : '<div class="pbcard said"><div class="pbq small">' + esc(row[1]) + '</div><div class="pba' + pbFit(row[2], 18, 34) + '">' + esc(row[2]) + '</div><div class="pbfact">' + esc(row[3]) + '</div></div>' +
      '<div class="pbacts"><div class="pbwholbl" id="pbtiewho">Who was closest?</div><div class="pbwho" role="group" aria-labelledby="pbtiewho">' + top.map(who).join("") + '</div>' +
      '<button class="b4btn gold" onclick="pbFinal()"' + (T.w >= 0 ? "" : " disabled") + '>The final scores</button>' +
      '<button class="pbquiet" onclick="pbTieAgain()">Still level? Another question</button></div>';
  const level = pbList(top.map(x => x.n)) + (top.length > 2 ? " are all level on " : " are level on ") + top[0].pts + ".";
  return b4Page({ title: "Tie-breaker", ctx: "Level on " + top[0].pts, back: "pbBack()", leave: "pbAskLeave()", cls: "pbpage pb-play pb-tie qfit" + (T.shown ? " shown" : "") + (PB_POP >= 0 ? " still" : ""), body:
    (!T.shown ? '<p class="pblead">' + esc(level) + ' One question: every team writes down a number, and the closest wins.</p>' : "") + card });
}

/* ---------- the pack ---------- */
/* THE PACK FOR THE APP'S SIDE (the Men / Women / Combined switch, 10 Dec 2026). The pack has 444 rows from the women's decks (a source
   in PB_WOMEN). Men leaves them out, as the pack was before they came; Women is those alone, in the themes that hold PB_W_MIN of them
   (World Cups, the Euros, Cup finals, Managers, Scorers, Records, Stories and the Tens) and the Surprise round; Combined is the
   whole pack. PBK is the view, its rows and themes re-indexed; PBK_RAW the file. A night in progress carries its own rows */
const PB_WOMEN = /women|NWSL|Leeuwinnen|Vrouwen|Femminile|Liga F|Première Ligue|Frauen/i;
const PB_W_MIN = 40;
let PBK_RAW = null, PBK_SIDE = null;
const pbSide = () => { try{ return typeof appSide === "function" ? appSide() : "men"; }catch(e){ return "men"; } };
function pbSidePack(raw, side){
  if(side === "combined") return raw;
  const ws = new Set((raw.src || []).map((x, i) => PB_WOMEN.test(x) ? i : -1).filter(i => i >= 0));
  const keep = r => side === "women" ? ws.has(r[5]) : !ws.has(r[5]);
  const at = new Map(), rows = [];
  raw.rows.forEach((r, i) => { if(keep(r)){ at.set(i, rows.length); rows.push(r); } });
  const map = list => (list || []).filter(i => at.has(i)).map(i => at.get(i));
  const themes = raw.themes.map(t => Object.assign({}, t, { rows: map(t.rows) })).filter(t => t.all || side !== "women" || t.rows.length >= PB_W_MIN);
  const clubs = {};
  for(const k of Object.keys(raw.clubs || {})){ const l = map(raw.clubs[k]); if(l.length) clubs[k] = l; }
  return { v: raw.v, src: raw.src, rows, themes, clubs, side };
}
function pbSideSync(){
  if(!PBK_RAW) return;
  const side = pbSide();
  if(PBK && PBK_SIDE === side) return;
  PBK = pbSidePack(PBK_RAW, side); PBK_SIDE = side;
}
function pbLoad(){
  if(PBK_RAW){ pbSideSync(); return Promise.resolve(PBK); }
  if(PBK) return Promise.resolve(PBK);
  return fetch("assets/pub/rounds.json").then(r => { if(!r.ok) throw new Error("pack"); return r.json(); }).then(j => { PBK_RAW = j; PBK = null; pbSideSync(); return PBK; });
}
/* the favourite club's round, if the pack has one */
function pbClub(){
  try{
    let k = null;
    try{ k = (acctLocal().fav || {}).club; }catch(e){}
    if(!k) k = (mine().fav || {}).club;
    if(!k || !PBK || !PBK.clubs[k]) return null;
    return { id: "club:" + k, name: listsClubName(k) };
  }catch(e){ return null; }
}

/* ---------- the way in ---------- */
function pbEnter(){
  pbSideSync();   // the side may have changed since the pack came
  const s = pubStore(), N = s.night;
  PB = null;
  if(N && N.view === "final" && !(Date.now() - (+N.at || 0) < PB_KEEP_FINAL_MS)){ s.night = null; pubSave(s); }
  else if(N && N.view === "final"){ PB = N; PUB_VIEW = "final"; }
  else if(N){ PUB_VIEW = "resume"; }
  if(!PB && PUB_VIEW !== "resume") pbSetupOpen(s);
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function pbSetupOpen(s){
  const c = (s || pubStore()).cfg || null, names = (s || pubStore()).names, o = c || {};
  PBS = { rounds: PB_ROUNDS.includes(o.rounds) ? o.rounds : 4, per: PB_PER.includes(o.per) ? o.per : 8, level: PB_PLAN[o.level] ? o.level : "mixed", mode: pbModeOf(c),
    n: PB_TEAMS.includes(o.n) ? o.n : 4, pick: false, themes: [], names: Array.isArray(names) ? names.slice(0, 8) : [] };
  PUB_VIEW = "setup";
}

/* ---------- the set-up ---------- */
function pbSet(k, v){
  audio();
  if(k === "n") v = Math.max(PB_TEAMS[0], Math.min(PB_TEAMS[PB_TEAMS.length - 1], v | 0));
  if(k === "paper"){ k = "mode"; v = v ? "end" : "tick"; }   // the old switch, for anything still calling it
  PBS[k] = v;
  if(k === "rounds" && PBS.themes.length > v) PBS.themes = PBS.themes.slice(0, v);
  render();
}
function pbName(i, v){ if(PBS){ PBS.names[i] = String(v || "").slice(0, 22); } }
function pbPick(id){
  audio();
  const t = PBS.themes, at = t.indexOf(id);
  if(at >= 0) t.splice(at, 1);
  else if(t.length >= PBS.rounds) return toast(pbPlural(PBS.rounds, "round") + ", so that many themes. Take one off first.");
  else t.push(id);
  render();
}
/* a choice as full-width buttons, each a 48 px target: the chosen one white */
const pbSeg = (label, vals, cur, key, text) => b4Sec(label) + '<div class="b6seg pbseg" role="group" aria-label="' + esc(label) + '">' +
  vals.map(v => '<button aria-pressed="' + (v === cur) + '" onclick="pbSet(\'' + key + '\',' + (typeof v === "string" ? "'" + v + "'" : v) + ')">' + (text ? text(v) : v) + '</button>').join("") + '</div>';
function pbThemesHTML(){
  const c = PBS, chip = t => { const at = c.themes.indexOf(t.id) + 1;
    return '<button class="pbth' + (at ? " on" : "") + '" aria-pressed="' + !!at + '" onclick="pbPick(\'' + t.id + '\')">' + (at ? '<i>' + at + '</i>' : "") + esc(t.name) + '</button>'; };
  const mine = pbClub();
  return (mine ? '<div class="pbgroup"><small>Your club</small><div class="pbths">' + chip(mine) + '</div></div>' : "") +
    PB_GROUPS.map(g => '<div class="pbgroup"><small>' + esc(g[1]) + '</small><div class="pbths">' + PBK.themes.filter(t => t.g === g[0]).map(chip).join("") + '</div></div>').join("");
}
/* how many teams: minus, the number, plus */
function pbTeamsHTML(n){
  const lo = PB_TEAMS[0], hi = PB_TEAMS[PB_TEAMS.length - 1];
  return '<div class="pbcount" role="group" aria-label="How many teams">' +
    '<button class="pbpm" onclick="pbSet(\'n\',' + (n - 1) + ')"' + (n <= lo ? " disabled" : "") + ' aria-label="One team fewer">−</button>' +
    '<b aria-live="polite">' + pbPlural(n, "team") + '</b>' +
    '<button class="pbpm" onclick="pbSet(\'n\',' + (n + 1) + ')"' + (n >= hi ? " disabled" : "") + ' aria-label="One team more">+</button></div>';
}
function pbSetupHTML(){
  const c = PBS; c.mode = pbModeOf(c);
  const head = { title: "Pub Night", ctx: "Set the night up", back: "pbClose()", cls: "pbpage pb-setup", rules: ["pub", "setup"] };
  if(!PBK) return b4Page(Object.assign(head, { ctx: "One moment" }));
  const left = c.rounds - c.themes.length;
  const pickHint = !c.pick ? (c.rounds >= 4 ? "A new mix every night, and the last round is the Surprise round." : "A new mix every night.")
    : !c.themes.length ? "Tap them in the order you want them." : left ? (left === 1 ? "One more to pick, or we’ll pick it for you." : left + " more to pick, or we’ll pick them for you.") : "That’s your night.";
  const names = Array.from({ length: c.n }, (_, i) => '<input class="partyname pbname" maxlength="22" placeholder="' + esc(PB_NAMES[i]) + '" aria-label="Team ' + (i + 1) + '" value="' + esc(String(c.names[i] || "")) + '" oninput="pbName(' + i + ',this.value)">').join("");
  return b4Page(Object.assign(head, { body:
    '<p class="pblead">You read, they shout. The phone is your card; everyone else needs a pen and a beer mat.</p>' +
    pbSeg("Rounds", PB_ROUNDS, c.rounds, "rounds") + pbSeg("Questions a round", PB_PER, c.per, "per") +
    pbSeg("How hard", PB_LEVELS.map(l => l[0]), c.level, "level", v => PB_LEVELS.find(l => l[0] === v)[1]) +
    '<p class="pbhint">' + esc(PB_LEVELS.find(l => l[0] === c.level)[2]) + '</p>' +
    b4Sec("Themes") + '<div class="b6seg pbseg" role="group" aria-label="Themes"><button aria-pressed="' + !c.pick + '" onclick="pbSet(\'pick\',false)">Surprise me</button><button aria-pressed="' + c.pick + '" onclick="pbSet(\'pick\',true)">We’ll pick</button></div>' +
    '<p class="pbhint">' + esc(pickHint) + '</p>' + (c.pick ? pbThemesHTML() : "") +
    pbSeg("Scoring", PB_MODES.map(m => m[0]), c.mode, "mode", v => PB_MODES.find(m => m[0] === v)[1]) +
    '<p class="pbhint">' + esc(PB_MODES.find(m => m[0] === c.mode)[2]) + '</p>' +
    b4Sec("Teams") + pbTeamsHTML(c.n) + '<div class="partynames pbnames">' + names + '</div>' +
    '<p class="pbsum">' + pbPlural(c.rounds, "round") + ', ' + (c.rounds * c.per) + ' questions, about ' + pbMinutes(c.rounds, c.per) + ' minutes.</p>' +
    b4Btn("Kick off", "pbStart()", "gold") }));
}
/* THE QUIZMASTER ISN'T A TEAM (fix round). Whoever holds the phone sees every answer, so the phone's own member is taken off the night's
   Together places (index.html's control won't offer them either); fewer than two members left and the night doesn't count for a league */
function pbNoHost(tg){
  try{
    if(!tg || !Array.isArray(tg.ids) || typeof tgMine !== "function") return tg || null;
    const L = (tgMine().leagues || []).find(l => l.id === tg.league), me = L && (L.members || []).find(m => m.me);
    if(!me) return tg;
    const ids = tg.ids.map(u => u === me.user_id ? null : u), min = typeof TG_MIN_MEMBERS === "number" ? TG_MIN_MEMBERS : 2;
    return ids.filter(Boolean).length >= min ? Object.assign({}, tg, { ids }) : null;
  }catch(e){ return tg || null; }
}
function pbStart(){
  audio();
  if(!PBK || !PBS) return;
  const c = PBS, s = pubStore(), mine = pbClub();
  PB = pbBuild(PBK, c, s, null, mine ? mine.name : null);
  if(typeof tgTake === "function") PB.tg = pbNoHost(tgTake("pub", PB.teams.map(T => T.n)));   // Together: which teams are league members (index.html)
  s.cfg = { rounds: c.rounds, per: c.per, level: c.level, mode: pbModeOf(c), n: c.n };
  s.names = c.names.map(n => String(n || "").trim());
  s.last = PB.rounds.map(R => R.t);
  s.night = PB;
  pubSave(s);
  pbScreenOn();
  pbTo("break");
}

/* ---------- carrying on ---------- */
function pbWhere(N){
  if(N.r >= N.rounds.length) return N.view === "tie" ? "All the rounds are done, and there’s a tie at the top" : "All the rounds are done";
  return "Round " + (N.r + 1) + " of " + N.rounds.length + (N.view === "play" ? ", question " + (N.q + 1) : "");
}
/* who leads, from the real scores: the rounds done and, mid-round, the round under way */
function pbLeadLine(N){
  if(!N.teams.length) return "";
  const upto = Math.min(N.r + (N.view === "play" ? 1 : 0), N.rounds.length), B = pbBoard(N, upto, true);
  const top = B.length && B[0].pts ? B.filter(x => x.rank === 1) : [];
  return top.length === 1 ? top[0].n + " lead on " + top[0].pts + "." : top.length > 1 ? pbList(top.map(x => x.n)) + " are level on " + top[0].pts + "." : "";
}
function pbResumeHTML(){
  const N = pubStore().night;
  if(!N){ pbSetupOpen(); return pbSetupHTML(); }
  const lead = pbLeadLine(N), sub = pbWhere(N) + "." + (lead ? " " + lead : "");
  const more = N.r < N.rounds.length;
  return b4Page({ title: "Pub Night", ctx: "Your night’s still going", back: "pbClose()", cls: "pbpage pb-resume", rules: ["pub", "resume"], body:
    b4Q("Carry on where you left off?", esc(sub)) + '<div class="pbbreak"><small>' + esc(more ? "Up next" : "Last orders") + '</small><b>' + esc(more ? N.rounds[N.r].name : N.view === "tie" ? "The tie-breaker" : "The final scores") + '</b></div>' +
    b4Btn("Carry on", "pbCarryOn()", "gold") + b4Btn("Start a new night", "pbAskNew()", "quiet") });
}
function pbCarryOn(){
  audio();
  const N = pubStore().night;
  if(!N) return;
  PB = N;
  pbScreenOn();
  pbLoad().catch(() => {});   // the pack, for a tie-breaker at the end
  pbTo(N.view === "play" ? "play" : N.view === "tie" && N.tb ? "tie" : "break");
}
function pbAskNew(){
  audio();
  sheet('<h2>Start a new night?</h2><p>The one you left off goes in the bin.</p><button class="b4btn gold" onclick="closeSheet()">Keep it</button><button class="b4btn quiet pbonsheet" onclick="pbBinIt()">Start a new one</button>');
}
function pbBinIt(){
  audio(); closeSheet();
  pbForget();
  pbSetupOpen();
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function pbForget(){ const s = pubStore(); s.night = null; pubSave(s); PB = null; }

/* ---------- getting about ---------- */
function pbKeep(){ if(!PB) return; const s = pubStore(); s.night = PB; pubSave(s); }
function pbTo(view){
  pbClockStop();
  PB_POP = -1; PB_AGAIN = false;
  PUB_VIEW = view;
  if(PB){ PB.view = view; PB.at = Date.now(); pbKeep(); }
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function pbScreenOn(){ try{ wakeLock(); }catch(e){} }
/* the phone drops the screen lock when a call takes over */
try{ document.addEventListener("visibilitychange", () => { if(!document.hidden && (PUB_VIEW === "play" || PUB_VIEW === "tie")) pbScreenOn(); }); }catch(e){}
function pbClose(){
  pbClockStop();
  PUB_VIEW = null; PB = null; PBS = null;
  render();
  try{ feelScrollBack("home"); }catch(e){}
}
/* ‹ undoes one step, always: a host always mis-taps */
function pbBack(){
  audio();
  const N = PB;
  if(!N) return pbClose();
  pbClockStop();
  if(N.view === "final") return pbTo(N.tb ? "tie" : "break");
  if(N.view === "tie"){
    if(N.tb && N.tb.shown){ N.tb.shown = false; N.tb.w = -1; pbKeep(); return render(); }
    return pbTo("break");
  }
  if(N.view === "break"){
    if(pbTwoPages(N) && N.seen === N.r){ N.seen = -1; pbKeep(); render(); try{ window.scrollTo(0, 0); }catch(e){} return; }
    if(N.r > 0){ N.r--; N.q = N.rounds[N.r].rows.length - 1; N.shown = !pbEnd(N); return pbTo("play"); }
    if(N.asked) return pbAskLeave();
    pbForget();
    if(!PBS) pbSetupOpen();
    PUB_VIEW = "setup"; render();
    return;
  }
  PB_POP = -1;
  if(N.shown){ N.shown = false; pbKeep(); return render(); }
  if(N.q > 0){ N.q--; N.shown = !pbEnd(N); pbKeep(); return render(); }
  pbTo("break");
}
/* the clock stands still while this sheet (or any sheet) is up. The shared leave sheet (the sweep, wave 3): gold Keep going,
   then Leave as the quiet choice (the place is kept), and End the night under it for a host who is done */
function pbAskLeave(){
  audio();
  sheet('<h2>Leave for now?</h2><p>Your place is kept. Open Pub Night and carry on.</p><button class="b4btn gold" onclick="closeSheet()">Keep going</button><button class="b4btn quiet" onclick="pbStop()">Leave</button><button class="b4btn quiet pbonsheet" onclick="pbEndNight()">End the night</button>');
}
function pbStop(){ audio(); closeSheet(); pbKeep(); pbClose(); }
function pbEndNight(){
  audio(); closeSheet();
  if(!PB) return;
  pbClockStop();
  const N = PB;
  /* answers at the end: the question on the screen has been read, so it counts, and the round's answers and scores come first */
  if(pbEnd(N) && N.view === "play"){
    const row = N.rounds[N.r].rows[N.q], s = pubStore(); pbUse(s, row[0]); pubSave(s);
    N.asked = true; N.shown = true;
  }
  if(!pbCut(N)){ pbForget(); return pbClose(); }
  if(pbEnd(N)) return pbTo("break");
  pbToFinal();
}

/* ---------- the break: the round ahead, and from round two the round just done ---------- */
function pbJoker(t){
  audio();
  if(PB && pbJokerSet(PB, PB.r, t)) try{ haptic("select"); }catch(e){}
  PB_POP = t;
  pbKeep(); render();
}
function pbJokersHTML(N){
  const btn = (T, t) => { const spent = T.j >= 0 && T.j < N.r, on = T.j === N.r;
    return '<button class="pbteam pbjk' + (on ? " on" : "") + (t === PB_POP ? " pop" : "") + '" aria-pressed="' + on + '"' + (spent ? " disabled" : "") + ' onclick="pbJoker(' + t + ')"><span>' + esc(T.n) + '</span><i>' + (spent ? "Played" : on ? "Doubled ×2" : "Joker") + '</i></button>'; };
  return b4Sec("Joker on this round?") + '<div class="pbwho">' + N.teams.map(btn).join("") + '</div><p class="pbhint">One each, one round, double points.</p>';
}
const pbAnswersHTML = R => '<details class="pbagain"' + (PB_AGAIN ? " open" : "") + ' ontoggle="PB_AGAIN=this.open"><summary>All the answers again</summary><ol>' +
  R.rows.map(r => '<li><span>' + esc(r[1]) + '</span><b>' + esc(r[2]) + '</b></li>').join("") + '</ol></details>';
/* answers at the end: the round's answers, big, for the host to read out one by one */
const pbAnswersListHTML = R => '<ol class="pbans">' + R.rows.map((r, i) => '<li><small>' + (i + 1) + '. ' + esc(r[1]) + '</small><b>' + esc(r[2]) + '</b><em>' + esc(r[3]) + '</em></li>').join("") + '</ol>';
function pbScoresHTML(N){
  const r = N.r - 1, B = pbBoard(N, N.r, true), was = {};
  pbBoard(N, r, true).forEach(x => { was[x.t] = x.pts; });
  return b4Table(["", "Team", "Round", "Total"], B.map(x => ({ cls: "pbt" + x.t + (x.rank === 1 && x.pts > 0 ? " ptylead" : ""),
    cells: [x.rank, esc(x.n) + (x.j === r ? '<i class="pbj" title="Joker">J</i>' : ""), pbRoundPts(N, r, x.t), '<b class="pbtot" data-a="' + (was[x.t] | 0) + '">' + x.pts + '</b>'] })), { w: 76 });
}
/* answers at the end: each team's score for the round, minus and plus; a joker doubles it by itself */
function pbStep(t, d){
  audio();
  const N = PB;
  if(!N || !pbEnd(N) || N.r < 1) return;
  const r = N.r - 1, now = ((N.sc && N.sc[r]) || [])[t];
  pbScoreSet(N, r, t, (now == null ? 0 : now) + d);
  try{ haptic("select"); }catch(e){}
  pbKeep(); render();
}
function pbStepsHTML(N, r){
  const most = N.rounds[r].rows.length, sc = (N.sc && N.sc[r]) || [];
  const row = (T, t) => { const v = sc[t] == null ? 0 : sc[t], j = T.j === r;
    return '<div class="pbstepper"><span class="n">' + esc(T.n) + (j ? '<i class="pbj" title="Joker">J</i>' : "") + '</span>' +
      '<button class="pbpm" onclick="pbStep(' + t + ',-1)"' + (v <= 0 ? " disabled" : "") + ' aria-label="' + esc("One fewer for " + T.n) + '">−</button>' +
      '<b aria-label="' + esc(T.n + ": " + v + (j ? ", doubled to " + v * 2 : "")) + '">' + v + (j ? '<small>×2</small>' : "") + '</b>' +
      '<button class="pbpm" onclick="pbStep(' + t + ',1)"' + (v >= most ? " disabled" : "") + ' aria-label="' + esc("One more for " + T.n) + '">+</button></div>'; };
  return b4Sec("Round " + (r + 1) + " scores") + '<div class="pbsteps">' + N.teams.map(row).join("") + '</div><p class="pbhint">How many each team got right, out of ' + most + '. A joker doubles it.</p>';
}
/* THE BREAK, IN TWO (the fun round): the round just done (its answers, the scores to put in, how it stands) has a page of its own,
   then the round ahead (its name, the jokers, Start); they were one long page, the table and the next round's intro stacked.
   N.seen is the break whose first page has been passed. The last break and a night with nobody to score keep one page */
/* a night's own name for the moments played once: its first question's id and when it began */
const pbNightKey = N => { try{ return N.rounds[0].rows[0][0] + "@" + (N.t0 || 0); }catch(e){ return ""; } };
const pbTwoPages = N => N.r > 0 && N.r < N.rounds.length && (pbEnd(N) || N.teams.length > 0);
const pbOnTable = N => pbTwoPages(N) && N.seen !== N.r;
function pbBreakHTML(){
  const N = PB, done = N.r >= N.rounds.length, R = N.rounds[N.r], pr = N.r - 1, prev = N.rounds[pr], scoring = N.teams.length > 0, end = pbEnd(N);
  const cta = done ? (scoring ? "The final scores" : "That’s the night") : "Start round " + (N.r + 1);
  if(pbOnTable(N)) return pbBreakTableHTML();
  let top = "";
  if(prev && pbTwoPages(N)) top = "";
  else if(prev && end) top = '<div class="pbswap"><b>The answers</b><small>' + esc(pbDoneLine(prev)) + ' Read the answers out, then the teams swap papers and mark each other’s.</small></div>' +
    pbAnswersListHTML(prev) + (scoring ? pbStepsHTML(N, pr) : "") + (scoring && !done ? b4Sec("The table") + pbScoresHTML(N) : "");
  else if(prev) top = '<div class="pbswap"><b>Round ' + (pr + 1) + ' done</b><small>' + esc(pbDoneLine(prev)) + (scoring && !done ? " Here’s how it stands." : "") + '</small></div>' +
    (scoring && !done ? pbScoresHTML(N) : "") + pbAnswersHTML(prev);
  return b4Page({ title: "Pub Night", ctx: done ? "End of the night" : "Round " + (N.r + 1) + " of " + N.rounds.length, back: "pbBack()", leave: "pbAskLeave()", cls: "pbpage pb-break" + (end ? " pb-end" : ""), body:
    top +
    (done && scoring ? '<p class="pblead">That was the last round. The final scores are next.</p>' : "") +
    (R ? '<div class="pbbreak"><small>Round ' + (N.r + 1) + ', ' + pbPlural(R.rows.length, "question") + '</small><b>' + esc(R.name) + '</b><em>' + esc(R.line) + '</em></div>' : "") +
    (!prev ? '<p class="pblead">Phones away, pens out. No conferring with other tables.' + (end ? " Write your answers down: they come at the end of the round." : "") + '</p>' : "") +
    (R && scoring ? pbJokersHTML(N) : "") +
    b4Btn(cta, "pbBreakGo()", "gold") });
}
/* the first page of a break: the round done, then Next: Round 3 */
function pbBreakTableHTML(){
  const N = PB, pr = N.r - 1, prev = N.rounds[pr], scoring = N.teams.length > 0, end = pbEnd(N), lead = pbLeadLine(N);
  const top = end
    ? '<div class="pbswap"><b>The answers</b><small>' + esc(pbDoneLine(prev)) + ' Read the answers out, then the teams swap papers and mark each other’s.</small></div>' +
      pbAnswersListHTML(prev) + (scoring ? pbStepsHTML(N, pr) + b4Sec("The table") + pbScoresHTML(N) : "")
    : '<div class="pbswap"><b>Round ' + (pr + 1) + ' done</b><small>' + esc(pbDoneLine(prev)) + ' Here’s how it stands.' + (lead ? " " + esc(lead) : "") + '</small></div>' +
      pbScoresHTML(N) + pbAnswersHTML(prev);
  return b4Page({ title: "Pub Night", ctx: "Round " + (pr + 1) + " of " + N.rounds.length + " done", back: "pbBack()", leave: "pbAskLeave()", cls: "pbpage pb-break pb-table" + (end ? " pb-end" : ""), body:
    top + b4Btn("Next: round " + (N.r + 1), "pbBreakOn()", "gold") });
}
/* on to the round ahead: the wipe between rounds */
function pbBreakOn(){
  audio();
  const N = PB;
  if(!N || !pbOnTable(N)) return;
  N.seen = N.r; PB_AGAIN = false;
  pbKeep();
  const go = () => { render(); try{ window.scrollTo(0, 0); }catch(e){} };
  const f = typeof fxk === "function" ? fxk() : null;
  if(f) f.wipe(go); else go();
}
function pbBreakGo(){
  audio();
  const N = PB;
  if(!N) return;
  if(N.r >= N.rounds.length) return pbToFinal();
  N.seen = N.r;
  N.q = 0; N.shown = false;
  pbScreenOn();
  pbTo("play");
}

/* ---------- a question ---------- */
const pbTrk = () => "pb-" + PB.r + "-" + PB.q + (PB.shown ? "s" + PB.got[PB.r][PB.q] : "q");
/* the MLS look (stream nov-a): a word of twelve letters or more takes the small size, so a long name keeps its word whole */
const pbFit = (t, a, b) => /\S{12,}/.test(t) ? " long" : t.length <= a ? " big" : t.length > b ? " long" : "";
function pbPlayHTML(){
  const N = PB, R = N.rounds[N.r], row = R.rows[N.q], last = N.q + 1 >= R.rows.length, scoring = N.teams.length > 0, end = pbEnd(N);
  const tag = row[5] ? '<span class="pbtag">' + esc(row[5]) + '</span>' : "";
  const who = (T, t) => { const on = !!(N.got[N.r][N.q] & (1 << t)), j = T.j === N.r;
    return '<button class="pbteam pbgot' + (on ? " on" : "") + (t === PB_POP ? " pop" : "") + '" aria-pressed="' + on + '" onclick="pbGot(' + t + ')"><span>' + esc(T.n) + (j ? '<em class="pbx2" title="Joker: doubled">×2</em>' : "") + '</span>' +
      '<i class="pbtick"' + (on ? ' role="img" aria-label="Got it"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ' aria-hidden="true">') + '</i></button>'; };
  const clock = '<button id="pbclockgo" class="pbquiet" onclick="pbClock()">Give them ' + PB_CLOCK_S + ' seconds</button>';
  const card = end
    ? '<div class="pbcard ask">' + tag + '<div class="pbq' + pbFit(row[1], 62, 92) + '">' + esc(row[1]) + '</div></div><div id="pbclock" class="pbclock" hidden></div>' +
      '<div class="pbacts">' + b4Btn(last ? "End of the round" : "Next question", "pbNext()", "gold") + clock + '</div>'
    : !N.shown
    ? '<div class="pbcard ask">' + tag + '<div class="pbq' + pbFit(row[1], 62, 92) + '">' + esc(row[1]) + '</div></div><div id="pbclock" class="pbclock" hidden></div>' +
      '<div class="pbacts">' + b4Btn("Show answer", "pbShow()", "gold") + clock + '</div>'
    : '<div class="pbcard said"><div class="pbq small">' + esc(row[1]) + '</div><div class="pba' + pbFit(row[2], 18, 34) + '">' + esc(row[2]) + '</div><div class="pbfact">' + esc(row[3]) + '</div></div>' +
      '<div class="pbacts goon">' + (scoring ? '<div class="pbwholbl" id="pbwho">Who got it?</div><div class="pbwho' + (N.teams.length > 4 ? " tight" : "") + '" role="group" aria-labelledby="pbwho">' + N.teams.map(who).join("") + '</div>' : "") +
      b4Btn(last ? "End of the round" : "Next question", "pbNext()", "gold") + '</div>';
  return b4Page({ title: R.name, ctx: "Round " + (N.r + 1) + " of " + N.rounds.length + " · Question " + (N.q + 1) + " of " + R.rows.length, back: "pbBack()", leave: "pbAskLeave()", cls: "pbpage pb-play qfit" + (/\S{13,}/.test(R.name) ? " pblongword" : "") + (N.shown ? " shown" : "") + (end ? " pb-end" : "") + (PB_POP >= 0 ? " still" : ""), body:
    '<span hidden data-trk="' + pbTrk() + '"></span>' + card });
}
/* Show answer and Next sit in the same place, so a double tap on one mustn't also press the other */
function pbSettled(){ const now = Date.now(); if(now - PB_TAP < PB_SETTLE) return false; PB_TAP = now; return true; }
function pbShow(){
  audio();
  const N = PB;
  if(!N || N.shown || pbEnd(N) || !pbSettled()) return;
  pbClockStop();
  N.shown = true; N.asked = true; PB_POP = -1; PB_FX = { reveal: true };
  const row = N.rounds[N.r].rows[N.q], s = pubStore();
  pbUse(s, row[0]); s.night = N; pubSave(s);
  try{ haptic("select"); a11ySay(row[2] + ". " + row[3]); }catch(e){}
  render();
}
function pbGot(t){
  audio();
  if(!PB || !PB.shown) return;
  const on = pbToggle(PB, PB.r, PB.q, t);
  if(on) try{ haptic("select"); }catch(e){}
  PB_POP = t; PB_FX = on ? { got: t, x2: PB.teams[t] && PB.teams[t].j === PB.r } : null;
  pbKeep(); render();
}
function pbNext(){
  audio();
  const N = PB;
  if(!N) return;
  const end = pbEnd(N);
  if((!end && !N.shown) || !pbSettled()) return;
  PB_POP = -1;
  /* answers at the end: moving past a question is what reads it out for good */
  if(end){ const row = N.rounds[N.r].rows[N.q], s = pubStore(); N.asked = true; pbUse(s, row[0]); s.night = N; pubSave(s); }
  if(N.q + 1 < N.rounds[N.r].rows.length){ N.q++; N.shown = false; pbClockStop(); pbKeep(); render(); try{ window.scrollTo(0, 0); }catch(e){} return; }
  N.r++; N.q = 0; N.shown = false;
  pbTo("break");
}
/* the clock, only when asked: thirty seconds, a tap stops it, nobody waits for it. It stands still while a sheet is up (Leave) */
function pbClockStop(){ clearInterval(PB_TICK); PB_TICK = null; PB_LEFT = 0; }
const pbSheetUp = () => { try{ const o = typeof $ === "function" ? $("#overlay") : document.getElementById("overlay"); return !!(o && o.classList && o.classList.contains("show")); }catch(e){ return false; } };
function pbClockDraw(){
  try{
    const el = document.getElementById("pbclock");
    if(!el) return;
    el.hidden = !PB_TICK && PB_LEFT <= 0 && !el.dataset.done;
    el.innerHTML = PB_LEFT > 0 ? '<b>' + PB_LEFT + '</b><i style="--left:' + (PB_LEFT / PB_CLOCK_S) + '"></i>' : '<b>Time</b>';
    const go = document.getElementById("pbclockgo");
    if(go) go.textContent = PB_TICK ? "Stop the clock" : "Give them " + PB_CLOCK_S + " seconds";
  }catch(e){}
}
function pbClock(){
  audio();
  if(PB_TICK){ pbClockStop(); try{ const el = document.getElementById("pbclock"); if(el) el.hidden = true; document.getElementById("pbclockgo").textContent = "Give them " + PB_CLOCK_S + " seconds"; }catch(e){} return; }
  PB_LEFT = PB_CLOCK_S;
  pbClockDraw();
  PB_TICK = setInterval(() => {
    if(pbSheetUp()) return;
    PB_LEFT--;
    if(PB_LEFT <= 0){ clearInterval(PB_TICK); PB_TICK = null; try{ document.getElementById("pbclock").dataset.done = "1"; whistlefx(1); haptic("wrong"); }catch(e){} }
    pbClockDraw();
  }, 1000);
}

/* ---------- the end ---------- */
function pbFinal(){
  PB.r = PB.rounds.length;
  /* Your games (index.html, playLog): the night, once (kept on the night, which is saved), no XP and nobody's result */
  if(!PB.pl){ PB.pl = 1; try{ const B = !PB.teams.length ? [] : pbBoard(PB), top = B.filter(x => x.rank === 1);
    playLog({ game: "pub", xp: 0, label: pbPlural(PB.rounds.length, "round") + " · " + pbPlural(pbQuestions(PB), "question") + (top.length === 1 ? " · " + top[0].n + " won" : "") }); }catch(e){} }
  /* Together, once (PB.tgSent is kept with the night); the tie-breaker's winner places above the teams it beat. A night saved on
     paper before the fix round kept no score, so it sends nothing */
  if(!PB.paper && PB.teams.length && typeof tgSend === "function") try{ const B = pbBoard(PB), sc = PB.teams.map((T, t) => (B.find(x => x.t === t) || {}).pts || 0);
    tgSend(PB, "pub", sc, sc.map((v, t) => v * 10 + ((B.find(x => x.t === t) || {}).tb ? 1 : 0))); }catch(e){}
  pbTo("final");
  if(PB.teams.length){
    const won = () => { try{ if(PUB_VIEW === "final"){ celebrate(3, { type: "pubWin", n: 80 }); ching(); } }catch(e){} };
    let still = true; try{ still = typeof moOK === "function" ? !moOK() : true; }catch(e){}
    if(still) won(); else setTimeout(won, 700);
  }
}
/* the podium rises 3, then 2, then 1, a stripe burst off the winner's step as it lands (pbFx), then the table under it; once a night */
function pbPodiumHTML(B){
  const k = "pb:" + pbNightKey(PB) + ":" + B.map(x => x.t + "." + x.pts).join(","), seen = PB_FX_TBL === k;
  const step = (x, d) => x ? '<div class="pbstep s' + Math.min(x.rank, 3) + '" style="--d:' + d + 'ms"><span class="n">' + esc(x.n) + '</span><span class="p">' + x.pts + '</span><div class="blk">' + x.rank + '</div></div>' : "";
  return '<div class="pbpodium' + (B.length < 3 ? " two" : "") + (seen ? " still" : "") + '" data-k="' + esc(k) + '" aria-hidden="true">' + step(B[1], 140) + step(B[0], 300) + step(B[2], 0) + '</div>';
}
function pbFinalHTML(){
  const N = PB, head = { title: "Pub Night", ctx: "Full time", back: "pbBack()", cls: "pbpage pb-final" };
  const btns = b4Btn("Another night", "pbAnother()", "gold") + b4Btn("Share", "pbShare()", "dark") + b4Btn("Home", "pbDone()", "quiet");
  if(!N.teams.length) return b4Page(Object.assign(head, { body:
    b4Q("That’s the night.", esc(pbPlural(N.rounds.length, "round") + " and " + pbPlural(pbQuestions(N), "question") + ". Add up the beer mats, and may the best table win.")) + btns }));
  const B = pbBoard(N), top = B.filter(x => x.rank === 1), one = top.length === 1;
  return b4Page(Object.assign(head, { body:
    b4Q(one ? esc(top[0].n) : "A tie at the top", one ? (top[0].tb ? "won on the tie-breaker, with " + top[0].pts + " of " + top[0].max : "won with " + top[0].pts + " of " + top[0].max) : esc(pbList(top.map(x => x.n))) + ", on " + top[0].pts) +
    pbPodiumHTML(B) + '<div class="pbafter">' +
    b4Table(["", "Team", "Score"], B.map(x => ({ cells: [x.rank, esc(x.n) + (x.j >= 0 ? '<i class="pbj" title="Joker played">J</i>' : ""), '<b>' + x.pts + '</b><small> of ' + x.max + '</small>'] })), { w: 84 }) + btns + '</div>' }));
}
function pbShare(){
  audio();
  if(!PB) return;
  try{ tlmEvent("share", { what: "pub" }); }catch(e){}
  const text = pbShareText(PB);
  try{ if(navigator.share) return navigator.share({ title: "BALL", text }).catch(() => {}); }catch(e){}
  try{ navigator.clipboard.writeText(text).then(() => toast("Copied. Send it on."), () => toast("Could not copy", true)); }catch(e){ toast("Could not copy", true); }
}
function pbAnother(){ audio(); pbForget(); pbSetupOpen(); render(); try{ window.scrollTo(0, 0); }catch(e){} }
function pbDone(){ audio(); pbForget(); pbClose(); }

/* ---------- the screen ---------- */
function pbRender(st){
  try{ b6Tabs(null); }catch(e){}
  if(PUB_VIEW === "setup" && !PBS) pbSetupOpen();
  if(PUB_VIEW === "setup" && !PBK && !PBK_BUSY){
    PBK_BUSY = true;
    pbLoad().then(() => { PBK_BUSY = false; if(PUB_VIEW === "setup") render(); },
      () => { PBK_BUSY = false; if(PUB_VIEW === "setup"){ pbClose(); toast("That didn’t load. Try again in a moment.", true); } });
  }
  if(["break", "play", "tie", "final"].includes(PUB_VIEW) && !PB) PUB_VIEW = "setup";
  if(PUB_VIEW === "tie" && !PB.tb) PUB_VIEW = "final";
  /* something landing while a question is up calls render(): the question stays where it is, and so does the clock */
  if(PUB_VIEW === "play" && PB){ try{ if(st.querySelector("[data-trk='" + pbTrk() + "']")){ b6Paper(true); return; } }catch(e){} }
  st.innerHTML = PUB_VIEW === "play" ? pbPlayHTML() : PUB_VIEW === "break" ? pbBreakHTML() : PUB_VIEW === "tie" ? pbTieHTML() : PUB_VIEW === "final" ? pbFinalHTML() : PUB_VIEW === "resume" ? pbResumeHTML() : pbSetupHTML();
  /* Together: play for a league, above the teams (index.html). Both ways of scoring keep a score now, so PBS.paper is never set;
     the test is kept because _tests/together-test.js reads this line */
  if(PUB_VIEW === "setup" && PBS && !PBS.paper && typeof tgPlace === "function") tgPlace(st, ".pbnames", "pub");
  pbFx(st);
}
/* THE FUN KIT ON PUB NIGHT (the fun round, assets/fx/README.md), after the draw and once per moment; nothing without the kit, and with
   reduced motion or Lighter effects the end frame only (the counts land on their number at once):
   - the answer's reveal: the card turns over (pub.css) and the five stripes sweep the answer as it lands, no sound (the host reads it)
   - a team ticked on: the stripes across its chip; the joker team's ×2 pops off it
   - the round's table, the first time it is seen: the totals count up from the last round's, the rows slide from where they stood
     into the new order, the leader lights in gold
   - the podium: a stripe burst off the winner's step as it lands (the steps rise in pub.css) */
function pbFx(st){
  const f = typeof fxk === "function" ? fxk() : null, m = PB_FX; PB_FX = null;
  if(!f || !PB) return;
  try{
    if(PUB_VIEW === "play" && m && m.reveal){ const a = st.querySelector(".pba"); if(a) f.right(a, { sound: false, delay: 140 }); }
    if(PUB_VIEW === "play" && m && m.got != null){
      const b = st.querySelectorAll(".pbwho .pbteam")[m.got];
      if(b){ f.right(b, { sound: false }); if(m.x2 && typeof ptyFloat === "function") ptyFloat(b, "×2", { y: 8 }); }
    }
    if(PUB_VIEW === "break" && pbOnTable(PB)){
      const k = pbNightKey(PB) + ":" + PB.r;
      if(PB_FX_TBL === k) return;
      PB_FX_TBL = k;
      const rows = Array.from(st.querySelectorAll(".std-row[class*='pbt']")), ids = rows.map(el => (/\bpbt(\d+)\b/.exec(el.className) || [])[1]);
      const prev = {}; pbBoard(PB, PB.r - 1, true).forEach((x, i) => { prev[x.t] = i; });
      const moved = typeof fxSlideRows === "function" ? fxSlideRows(rows, ids, prev, { delay: 120 }) : 0;
      rows.forEach(el => { const b = el.querySelector(".pbtot"); if(b) f.count(b, +b.dataset.a || 0, +b.textContent || 0, { delay: 120, duration: 620 }); });
      rows.filter(el => el.classList.contains("ptylead")).forEach(el => { if(typeof ptyGlow === "function") ptyGlow(el, moved ? 640 : 520); });
    }
    if(PUB_VIEW === "final"){
      const pod = st.querySelector(".pbpodium[data-k]");
      if(!pod || pod.dataset.k === PB_FX_TBL) return;
      PB_FX_TBL = pod.dataset.k;
      if(!f.ok()) return;
      setTimeout(() => { const one = pod.querySelector(".pbstep.s1 .blk"); if(!one || !one.isConnected) return; const r = one.getBoundingClientRect(); f.burst(r.left + r.width / 2, r.top + 6, { size: "m" }); }, 680);
    }
  }catch(e){}
}

/* BALL 4 · THE TABLES: two games from the historic league tables (10 Dec 2026, test branch). Loaded by index.html (tbNeed) on the
   first open of either; the doors, the store's load and save and the shelf's lines are there, next to Transfer Trail's. A plain
   script with plain globals, like trail.js.

   WHERE DID THEY FINISH? (wf) A club and a season ("Ajax, Eredivisie 1995–96"); you pick the place on a grid of 1 to n, the size
   of that table. Exact is 3 points, one off 2, two off 1: ten a round, 30 at most. The answer comes with the table around it.
   GUESS THE TABLE (gtb) A season and five of its clubs, out of order. Tap one, tap another, they swap: put them in the order they
   finished. 2 for each in its right place, 1 for one place off; five seasons a round, 50 at most.

   THE DATA is assets/tables (_tools/build-tables.js): a file per league, every season, every row checked. A game only asks a season
   whose table is consistent (ok: 1): one table, every club the same games, goals and points that add up, the order following the
   points, the champion first. Skipped there and so never asked: groups, Belgium's split league since 2009-10 (the table is the
   regular season, the title came in the play-offs), seasons stopped early, France's bonus-point seasons, the ones the sources
   can't make add up. A point deduction is kept: the place is the place, and the answer says "docked 4 points". A shared place
   (Serie A's 1930s-60s) is the place both clubs had: either is exact.

   THE LEVELS. Easy: the clubs every fan knows (the league's big names), seasons since 1980, the top flights. Normal: the known clubs,
   since 1960. Hard: everything, back to 1888, the Eerste Divisie too. A round mixes three seasons that stand out (a title, a giant
   going down, a big club far from its usual place, a small one far above it) with seven others; a club once and a season at most
   twice a round, and the last 300 asked come last.

   THE SHAPE
     - ball4-tables (tablesStore in index.html, read fresh): {v, best: {"wf-easy": n, ...}, runs: {...}, league: "all"|id, seen: [...]}.
       best and runs follow the account (assets/sync/sync.js); seen is long and only a preference: it stays on the phone.
     - The rules are plain functions (tbPool, tbDealWF, wfPoints, tbDealGT, gtSwap, gtScore, tbRecord…), so _tests/tables-test.js
       can play without a screen. WF and GT are the rounds under way, WFD and GTD the last results; none is saved. */

const TB_LEVELS = [["easy", "Easy", "The big clubs, since 1980."], ["normal", "Normal", "The known clubs, since 1960."], ["hard", "Hard", "Every season back to 1888, the Eerste Divisie too."]];
const TB_TOPIC = { england: "premier", spain: "laliga", italy: "seriea", germany: "bundesliga", netherlands: "ere", "netherlands-2": "ere", belgium: "belgian", france: "general" };
const WF_N = 10, WF_PTS = [3, 2, 1], GT_N = 5, GT_CLUBS = 5, TB_SEEN = 300;
const GT_GAP = { easy: 3, normal: 2, hard: 1 };
let WF = null, WFD = null, GT = null, GTD = null, TB_BUSY = null;
const TB_DATA = { index: null, L: {} };

/* ---------- the data ---------- */
function tbLoad(ids){
  const get = u => fetch(u).then(r => { if(!r.ok) throw new Error(u); return r.json(); });
  return (TB_DATA.index ? Promise.resolve(TB_DATA.index) : get("assets/tables/index.json")).then(ix => {
    TB_DATA.index = ix;
    const want = (ids || ix.map(l => l.id)).filter(id => !TB_DATA.L[id]);
    return Promise.all(want.map(id => get("assets/tables/" + id + ".json").then(f => { TB_DATA.L[id] = f; })));
  });
}
/* the leagues a level plays: one picked, or all of them (Hard adds the second tier) */
function tbLeagues(level, league){
  const ix = TB_DATA.index || [];
  if(league && league !== "all" && ix.some(l => l.id === league)) return [league];
  return ix.filter(l => level === "hard" || l.tier === 1).map(l => l.id);
}
const tbLevelName = l => (TB_LEVELS.find(x => x[0] === l) || [])[1] || "";
const tbClub = (L, i) => { const c = L.clubs[i] || ["", "?", "", 2]; return { slug: c[0], name: c[1], now: c[2], fame: c[3] }; };
const tbSeasonName = (L, S) => S.l + " " + S.s;
/* a row's own words: champion, down, a play-off */
const tbStatus = r => r[10] === "c" ? "Champions" : r[10] === "r" || r[10] === "pr" ? "Relegated" : r[10] === "p" ? "Relegation play-off" : "";
const tbDown = S => S.t.filter(r => r[10] === "r" || r[10] === "pr").length;

/* ---------- Where did they finish? the pool and the deal ---------- */
/* every row of every consistent season of the leagues asked, with what a level needs to know: the era, how known the club is, and
   whether the season stands out for it (spice) */
function tbPool(ids, level){
  const out = [];
  for(const id of ids){
    const L = TB_DATA.L[id];
    if(!L) continue;
    /* a club's usual place: the median of its places as a share of the table, over the seasons in this file */
    const at = {};
    L.seasons.forEach(S => { if(S.ok) S.t.forEach(r => { const k = tbKeyClub(L, r[1]); (at[k] = at[k] || []).push(r[0] / S.n); }); });
    const med = {};
    for(const k in at){ const a = at[k].slice().sort((x, y) => x - y); med[k] = a[Math.floor(a.length / 2)]; }
    L.seasons.forEach((S, si) => {
      if(!S.ok) return;
      S.t.forEach((r, ri) => {
        const c = tbClub(L, r[1]), k = tbKeyClub(L, r[1]), m = med[k], far = Math.abs(r[0] / S.n - m) >= .35 && at[k].length >= 5;
        if(!tbFits(level, L, S, c)) return;
        const spice = (r[0] === 1 && c.fame <= 1) || (c.fame === 0 && (r[10] === "r" || r[10] === "pr")) || (far && c.fame <= 1) || (far && r[0] <= 3);
        out.push({ id, si, ri, k: id + "|" + S.s + "|" + k, club: k, season: id + "|" + S.s, spice });
      });
    });
  }
  return out;
}
/* a club across its names: its slug, or its name where the app doesn't know it */
const tbKeyClub = (L, i) => { const c = L.clubs[i]; return c[0] || "~" + c[1]; };
function tbFits(level, L, S, c){
  if(level === "easy") return L.tier === 1 && S.y >= 1980 && c.fame === 0 && !!c.slug;
  if(level === "normal") return L.tier === 1 && S.y >= 1960 && c.fame <= 1 && !!c.slug;
  return true;
}
/* ten for a round: three that stand out and seven more, a club once and a season at most twice, the ones not asked lately first */
function tbDealWF(pool, seen, rnd, n){
  rnd = rnd || Math.random; n = n || WF_N;
  const met = new Set(seen || []), shuffle = a => { for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fresh = shuffle(pool.filter(x => !met.has(x.k))), stale = shuffle(pool.filter(x => met.has(x.k)));
  const out = [], clubs = new Set(), seasons = {};
  const take = (list, want) => { for(const x of list){ if(out.length >= want) return; if(clubs.has(x.club) || (seasons[x.season] | 0) >= 2 || out.includes(x)) continue; out.push(x); clubs.add(x.club); seasons[x.season] = (seasons[x.season] | 0) + 1; } };
  take(fresh.filter(x => x.spice), 3);
  take(stale.filter(x => x.spice), 3);
  take(fresh, n); take(stale, n);
  return shuffle(out);
}
/* the pool a round is dealt from: the level's, or the next level's where one league on its own hasn't a dozen clubs for it (the
   Eredivisie's five big clubs can't make a round of ten on Easy) */
function tbPoolFor(ids, level){
  const clubs = p => new Set(p.map(x => x.club)).size;
  let pool = tbPool(ids, level);
  if(clubs(pool) < 12 && level === "easy") pool = tbPool(ids, "normal");
  if(clubs(pool) < 12) pool = tbPool(ids, "hard");
  return pool;
}
function tbSeasonsFor(ids, level){
  const ss = tbSeasons(ids, level);
  return ss.length >= 10 ? ss : tbSeasons(ids, "hard");
}
/* a pick against the place: 3 exact, 2 one off, 1 two off. A shared place is the place */
const wfPoints = (pick, pos) => WF_PTS[Math.abs(pick - pos)] || 0;
/* a question, read: the club as it was called, the season, the table's size and how many went down */
function wfRead(x){
  const L = TB_DATA.L[x.id], S = L.seasons[x.si], r = S.t[x.ri], c = tbClub(L, r[1]);
  return { L, S, r, c, pos: r[0], n: S.n, down: tbDown(S) };
}

/* ---------- Guess the table: the deal and the score ---------- */
/* a season and five of its clubs on five different places, at least gap places apart; on Easy and Normal clubs the app knows */
function tbSeasons(ids, level){
  const out = [];
  for(const id of ids){
    const L = TB_DATA.L[id];
    if(!L) continue;
    L.seasons.forEach((S, si) => {
      if(!S.ok || S.n < GT_CLUBS * 2) return;
      if(level === "easy" && !(L.tier === 1 && S.y >= 1990)) return;
      if(level === "normal" && !(L.tier === 1 && S.y >= 1960)) return;
      out.push({ id, si, k: id + "|" + S.s });
    });
  }
  return out;
}
function tbFive(L, S, level, rnd){
  rnd = rnd || Math.random;
  const gap = GT_GAP[level] || 1;
  const known = r => { const c = tbClub(L, r[1]); return !!c.slug && c.fame <= (level === "easy" ? 1 : 2); }, any = r => !!tbClub(L, r[1]).slug;
  /* the level's clubs first, then any the app knows; Hard comes closer together when it must, Easy and Normal never do: a
     season that can't give five far enough apart is skipped */
  const tries = level === "hard" ? [[known, gap], [() => true, 1]] : [[known, gap], [any, gap]];
  for(const [okRow, g] of tries){
    for(let t = 0; t < 300; t++){
      const rows = S.t.map((r, i) => i).filter(i => okRow(S.t[i]));
      const pick = [];
      while(pick.length < GT_CLUBS && rows.length){ const j = Math.floor(rnd() * rows.length); pick.push(rows.splice(j, 1)[0]); }
      if(pick.length < GT_CLUBS) break;
      const pos = pick.map(i => S.t[i][0]).sort((a, b) => a - b);
      if(pos.every((p, k) => !k || p - pos[k - 1] >= g)) return pick;
    }
  }
  return [];
}
function tbDealGT(seasons, seen, level, rnd, n){
  rnd = rnd || Math.random; n = n || GT_N;
  const met = new Set(seen || []), shuffle = a => { for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const list = shuffle(seasons.filter(x => !met.has(x.k))).concat(shuffle(seasons.filter(x => met.has(x.k))));
  const out = [];
  for(const x of list){
    if(out.length >= n) break;
    if(out.some(o => o.k === x.k)) continue;
    const L = TB_DATA.L[x.id], S = L.seasons[x.si], rows = tbFive(L, S, level, rnd);
    if(rows.length < GT_CLUBS) continue;
    /* shown out of order: never already right, and at most one in its place */
    const truth = rows.slice().sort((a, b) => S.t[a][0] - S.t[b][0]);
    let order = rows.slice();
    for(let t = 0; t < 50; t++){ shuffle(order); if(order.filter((r, i) => r === truth[i]).length <= 1) break; }
    out.push(Object.assign({}, x, { rows: truth, order }));
  }
  return out;
}
/* tap one, tap another: they swap. The same one twice lets go */
function gtSwap(T, slot){
  if(T.sel == null){ T.sel = slot; return "held"; }
  if(T.sel === slot){ T.sel = null; return "let go"; }
  const o = T.order, a = T.sel;
  [o[a], o[slot]] = [o[slot], o[a]];
  T.sel = null;
  return "swapped";
}
/* the five as you put them against the order they finished: 2 in its place, 1 one off. truth is the rows in their real order */
function gtScore(order, truth){
  return order.map((r, i) => { const d = Math.abs(truth.indexOf(r) - i); return d === 0 ? 2 : d === 1 ? 1 : 0; });
}

/* ---------- the store ---------- */
function tbMark(s, keys){
  const list = (s.seen || []).filter(k => !keys.includes(k)).concat(keys);
  s.seen = list.slice(Math.max(0, list.length - TB_SEEN));
}
/* a round over. A best only above what's there; a round of nothing is a round, not a best */
function tbRecord(s, game, level, score){
  s.best = s.best || {}; s.runs = s.runs || {};
  const k = game + "-" + level, before = s.best[k] | 0, best = score > before;
  if(best) s.best[k] = score;
  s.runs[k] = (s.runs[k] | 0) + 1;
  return { best, before };
}
const tbBest = (s, game, level) => ((s.best || {})[game + "-" + level]) | 0;
const tbRuns = (s, game, level) => ((s.runs || {})[game + "-" + level]) | 0;

/* ---------- the pieces ---------- */
function tbPatch(c, w){
  if(c.slug){
    const dpr = (typeof devicePixelRatio === "number" && devicePixelRatio) || 1, u = typeof crestURL === "function" ? crestURL(c.slug, "patch", Math.round(w * Math.min(dpr, 3))) : null;
    if(u) return '<img src="' + u + '" width="' + w + '" alt="">';
  }
  /* a club the app doesn't know: its initials on a plain disc, never someone else's crest */
  const ini = String(c.name || "?").replace(/[^A-Za-zÀ-ÿ0-9 ]/g, " ").split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join("").toUpperCase();
  return '<span class="tbini" style="width:' + w + 'px;height:' + w + 'px">' + esc(ini) + '</span>';
}
const tbFlag = cc => cc ? '<img class="tbflag" src="' + ccFlag(cc) + '" alt="" onerror="this.remove()">' : "";
/* today's name, where the club had another then */
const tbNow = c => c.now ? '<small class="tbnow">now ' + esc(c.now) + '</small>' : "";
/* a stretch of a season's table, MLS's standings: the rows around one place (and the champion over it, where it's further up) */
function tbTableHTML(L, S, rows, me, label){
  const z = r => r[10] === "c" ? "c" : r[10] === "r" || r[10] === "pr" ? "d" : null;
  const shown = [];
  rows.forEach((ri, k) => { if(k && ri - rows[k - 1] > 1) shown.push({ gap: true }); const r = S.t[ri], c = tbClub(L, r[1]);
    shown.push({ pos: r[0], tie: S.t.filter(x => x[0] === r[0]).length > 1, crest: tbPatch(c, 26), name: esc(c.name), sub: r[9] ? "docked " + r[9] + (r[9] === 1 ? " point" : " points") : "",
      vals: { gd: (r[6] - r[7] > 0 ? "+" : "") + (r[6] - r[7]), p: r[8] }, me: me != null && me.includes(ri), zone: z(r) }); });
  return stdHTML({ label: label || tbSeasonName(L, S), head: "Club", fit: true, cls: "tbstd", cols: [{ k: "gd", h: "GD", a: "goal difference" }, { k: "p", h: "Pts", b: true, a: "points" }],
    rows: shown, zones: { c: { label: "Champions", c: "top", s: 1 }, d: { label: "Relegated", c: "down", s: 2 } } });
}
/* the rows to show around place p: two either side, five in all, and the champion first where it isn't among them */
function tbAround(S, ri){
  const lo = Math.max(0, Math.min(ri - 2, S.t.length - 5)), rows = [];
  for(let i = lo; i < Math.min(S.t.length, lo + 5); i++) rows.push(i);
  if(rows[0] !== 0) rows.unshift(0);
  return rows;
}

/* ---------- the picker (both games) ---------- */
function tbPickHTML(game){
  const s = tablesStore(), lg = s.league || "all", ix = TB_DATA.index || [], W = game === "wf";
  const card = l => { const best = tbBest(s, game, l[0]), runs = tbRuns(s, game, l[0]);
    return '<button class="tblvl ' + l[0] + '" onclick="tbStart(\'' + game + '\',\'' + l[0] + '\')"' + (TB_BUSY ? " disabled" : "") + '><span class="m"><b>' + l[1] + '</b><small>' +
      esc(TB_BUSY === game + l[0] ? "One moment…" : l[2]) + '</small></span><span class="r"><b>' + (runs ? best : "–") + '</b><small>Best</small></span></button>'; };
  const chip = (id, label, cc) => '<button class="tbchip" aria-pressed="' + (lg === id) + '" onclick="tbSetLeague(\'' + id + '\')">' + (cc ? tbFlag(cc) : "") + '<span>' + esc(label) + '</span></button>';
  const chips = '<div class="tbchips" role="group" aria-label="Which league">' + chip("all", "All leagues") + ix.map(l => chip(l.id, l.n, l.cc)).join("") + '</div>';
  const lead = W ? "A club and a season. Where did they finish? Exact is 3 points, one place off 2, two off 1. Ten a round."
    : "A season and five of its clubs, out of order. Tap one, then another, to swap them: put the five in the order they finished.";
  return b4Page({ title: W ? "Where did they finish?" : "Guess the table", ctx: "Pick a level", back: "tbClose()", cls: "tbpage tb-pick", rules: W ? "wf" : "gtb", body:
    '<p class="tblead">' + lead + '</p>' + b4Sec("League") + chips + b4Sec("Level") + TB_LEVELS.map(card).join("") +
    '<p class="tbnote">' + (lg === "all" ? "Every league in the mix" : "One league") + '. Seasons whose table doesn’t add up, split leagues and seasons stopped early are never asked.</p>' });
}
function tbSetLeague(id){ audio(); const s = tablesStore(); s.league = id; tablesSave(s); try{ haptic("select"); }catch(e){} render(); }

/* ---------- a round ---------- */
function tbStart(game, level){
  audio();
  if(TB_BUSY) return;
  const s = tablesStore(), want = tbLeagues(level, s.league);
  if(!TB_DATA.index || want.some(id => !TB_DATA.L[id])){
    TB_BUSY = game + level; render();
    return tbLoad(TB_DATA.index ? want : null).then(() => { TB_BUSY = null; if(tbView(game) === "pick") tbStart(game, level); },
      () => { TB_BUSY = null; render(); toast("That didn’t load. Try again in a moment.", true); });
  }
  try{ wakeLock(); }catch(e){}
  if(game === "wf"){
    const items = tbDealWF(tbPoolFor(want, level), s.seen);
    tbMark(s, items.map(x => x.k)); tablesSave(s);
    WF = { level, items, i: 0, pick: null, shown: false, score: 0, exact: 0, log: [], xp: 0 };
    WFD = null; WF_VIEW = "run";
  } else {
    const tables = tbDealGT(tbSeasonsFor(want, level), s.seen, level);
    tbMark(s, tables.map(x => x.k)); tablesSave(s);
    GT = { level, tables, i: 0, shown: false, score: 0, perfect: 0, log: [], xp: 0 };
    GTD = null; GTB_VIEW = "run";
  }
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
const tbView = g => g === "wf" ? WF_VIEW : GTB_VIEW;

/* ---------- Where did they finish? the question ---------- */
function wfRunHTML(){
  const x = WF.items[WF.i], Q = wfRead(x), shown = WF.shown;
  const ctx = tbLevelName(WF.level) + " · " + (WF.i + 1) + " of " + WF.items.length + " · " + WF.score + (WF.score === 1 ? " point" : " points");
  const head = '<span hidden data-tbk="wf-' + WF.i + (shown ? "s" : "q") + '"></span>' +
    '<div class="tbclub"><span class="tbcrest">' + tbPatch(Q.c, 64) + '</span><b>' + esc(Q.c.name) + '</b>' + tbNow(Q.c) +
    '<span class="tbseason">' + tbFlag(Q.L.cc) + esc(tbSeasonName(Q.L, Q.S)) + '</span></div>';
  if(!shown){
    const btn = p => '<button class="tbpos" onclick="wfAnswer(' + p + ')" aria-label="' + ordinal(p) + '">' + p + '</button>';
    const grid = '<div class="tbgrid' + (Q.n > 20 ? " six" : "") + '" role="group" aria-label="Pick their place, 1 to ' + Q.n + '">' + Array.from({ length: Q.n }, (_, i) => btn(i + 1)).join("") + '</div>';
    const key = Q.n + " clubs" + (Q.down === 1 ? " · the bottom club went down" : Q.down ? " · the bottom " + Q.down + " went down" : "");
    return b4Page({ title: "Where did they finish?", ctx, back: "tbAskLeave()", leave: "tbAskLeave()", cls: "tbpage tb-run qfit", rules: ["wf", "q"], body:
      head + '<div class="tbq"><b>Where did they finish?</b><small>' + esc(key) + '</small></div>' + grid });
  }
  const p = WF.pick, pts = wfPoints(p, Q.pos), d = Math.abs(p - Q.pos);
  /* THE FUN ROUND: the verdict says good or bad (a nought said only "You said 3rd"), a marker slides from your place to
     theirs on a strip of the table, and exact answers in a row are a streak */
  const offBy = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"][d] || String(d);
  const verdict = d === 0 ? "Exact" : d === 1 ? "One off" : d === 2 ? "Two off" : "Not close: you said " + ordinal(p) + ", " + offBy.toLowerCase() + " places off";
  const run = d === 0 && WF.xrun >= 2 ? '<em class="wfrun">' + WF.xrun + ' exact in a row</em>' : "";
  const track = '<div class="wftrack" style="--n:' + Q.n + ';--from:' + p + ';--to:' + Q.pos + '" aria-hidden="true"><i class="line"></i><i class="you"></i><span class="go"><i class="real"></i></span>' +
    '<small class="lo">1</small><small class="hi">' + Q.n + '</small></div>';
  const st = tbStatus(Q.r), ded = Q.r[9] ? " · docked " + Q.r[9] + (Q.r[9] === 1 ? " point" : " points") : "";
  const tie = Q.S.t.filter(r => r[0] === Q.pos).length > 1 ? " (shared)" : "";
  return b4Page({ title: "Where did they finish?", ctx, back: "tbAskLeave()", leave: "tbAskLeave()", cls: "tbpage tb-run tb-shown", body:
    head + '<div class="tbverdict ' + (pts ? "ok" : "no") + '" role="status"><b>' + ordinal(Q.pos) + tie + '</b><span>' + esc(verdict) + (pts ? ", +" + pts : ", no points") + '</span>' +
      '<small>' + Q.r[8] + ' points' + esc(ded) + (st ? " · " + st : "") + '</small>' + run + '</div>' + track +
    tbTableHTML(Q.L, Q.S, tbAround(Q.S, x.ri), [x.ri]) +
    goOn(b4Btn(WF.i + 1 >= WF.items.length ? "Full time" : "Next club", "wfNext()", "gold")) });
}
function wfAnswer(p){
  if(!WF || WF.shown) return;
  audio();
  const x = WF.items[WF.i], Q = wfRead(x), pts = wfPoints(p, Q.pos);
  WF.pick = p; WF.shown = true; WF.score += pts; if(pts === 3) WF.exact++;
  WF.xrun = pts === 3 ? (WF.xrun | 0) + 1 : 0;
  WF.log.push({ id: x.id, si: x.si, ri: x.ri, pick: p, pos: Q.pos, pts });
  try{ playAdd(WF, progAnswer({ ok: pts >= 2, tier: WF.level, topic: TB_TOPIC[x.id] || "general" })); }catch(e){}
  try{ if(pts >= 2) fb.correct(null); else fb.wrong(null); }catch(e){}
  try{ a11ySay(Q.c.name + " finished " + ordinal(Q.pos) + (pts ? ". " + pts + (pts === 1 ? " point." : " points.") : ".")); }catch(e){}
  render();
  /* an exact streak of two and more: a small burst off its chip */
  if(WF.xrun >= 2) try{ const f = typeof fxk === "function" ? fxk() : null, at = f && f.at("#stage .wfrun"); if(at) setTimeout(() => f.burst(at.x, at.y, { size: "s" }), 260); }catch(e){}
}
function wfNext(){
  if(!WF || !WF.shown) return;
  audio();
  if(WF.i + 1 >= WF.items.length) return wfFinish();
  WF.i++; WF.pick = null; WF.shown = false;
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function wfFinish(){
  if(!WF) return;
  const { level, score, exact, log } = WF, s = tablesStore(), R = tbRecord(s, "wf", level, score);
  tablesSave(s);
  if(WF.xn) try{ playLog({ game: "wf", xp: WF.xp, score, of: WF.items.length * 3, label: tbLevelName(level) + " · " + score + " of " + WF.items.length * 3 }); }catch(e){}
  try{ progSave(progLoad()); }catch(e){}
  try{ tlmEvent("tables_done", { game: "wf", level, score, n: log.length }); }catch(e){}
  WFD = { level, score, exact, of: WF.items.length * 3, log, best: R.best, before: R.before, xp: WF.xp | 0 };
  WF = null; WF_VIEW = "done";
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
  if(R.best && score >= 15) try{ celebrate(3, { type: "matchWon" }); }catch(e){}
}
function wfDoneHTML(){
  const D = WFD, s = tablesStore();
  const rows = D.log.map(e => { const L = TB_DATA.L[e.id], S = L.seasons[e.si], c = tbClub(L, S.t[e.ri][1]);
    return '<li class="' + (e.pts === 3 ? "x" : e.pts ? "c" : "") + '"><span class="p">' + tbPatch(c, 26) + '</span><span class="n"><b>' + esc(c.name) + '</b><small>' + esc(tbSeasonName(L, S)) + '</small></span>' +
      '<span class="v"><b>' + ordinal(e.pos) + '</b><small>you ' + e.pick + '</small></span><span class="s">' + (e.pts ? "+" + e.pts : "0") + '</span></li>'; }).join("");
  return b4Page({ title: "Where did they finish?", ctx: tbLevelName(D.level), back: "tbBack()", cls: "tbpage tb-done", body:
    '<div class="tbscore"><span><b>' + D.score + '</b>of ' + D.of + '</span><span><b>' + D.exact + '</b>exact</span>' + (D.best ? '<span class="g nb"><b>New</b>best</span>' : '<span class="g"><b>' + tbBest(s, "wf", D.level) + '</b>best</span>') + '</div>' +
    tbXpLine(D.xp) + tbBestsHTML(s, "wf", D.level) + '<ol class="tblog">' + rows + '</ol>' +
    '<div class="tbacts">' + b4Btn("Go again", "tbStart('wf','" + D.level + "')", "gold") + b4Btn("Share", "tbShare('wf')", "dark") + '</div>' +
    '<div class="tbacts">' + b4Btn("Change level", "tbBack()", "quiet") + b4Btn("Home", "tbClose()", "quiet") + '</div>' });
}

/* ---------- Guess the table: the table ---------- */
function gtRunHTML(){
  const T = GT.tables[GT.i], L = TB_DATA.L[T.id], S = L.seasons[T.si], shown = GT.shown, sc = shown ? gtScore(T.order, T.rows) : null;
  const ctx = tbLevelName(GT.level) + " · " + (GT.i + 1) + " of " + GT.tables.length + " · " + GT.score + (GT.score === 1 ? " point" : " points");
  /* THE FUN ROUND: two clubs swapped slide past each other into their places (T.sw, once); at Lock it in the verdicts
     come top to bottom, then the rows slide into the order they really finished (--to), a full five is a moment */
  const sw = T.sw; T.sw = null;
  const fresh = shown && T.fx !== GT.i; if(shown) T.fx = GT.i;
  const row = (ri, k) => {
    const r = S.t[ri], c = tbClub(L, r[1]), held = T.sel === k;
    const mv = sw && (k === sw[0] || k === sw[1]) ? ' sw" style="--dy:' + (k === sw[0] ? sw[1] - sw[0] : sw[0] - sw[1]) : fresh ? ' tru" style="--k:' + k + ';--to:' + (T.rows.indexOf(ri) - k) : "";
    const mark = shown ? '<span class="tbreal ' + (sc[k] === 2 ? "x" : sc[k] ? "c" : "") + '"><b>' + ordinal(r[0]) + '</b><small>' + (sc[k] === 2 ? "+2" : sc[k] ? "+1" : "0") + '</small></span>' : '<span class="tbslot">' + (k + 1) + '</span>';
    return '<button class="tbrow' + (held ? " held" : "") + (shown ? " shown" : "") + mv + '"' + (shown ? " disabled" : "") + ' onclick="gtTap(' + k + ')" aria-pressed="' + held + '" aria-label="' +
      esc((k + 1) + " of five: " + c.name + (shown ? ", finished " + ordinal(r[0]) : held ? ", held: tap another club to swap" : "")) + '">' +
      mark + '<span class="p">' + tbPatch(c, 34) + '</span><span class="n"><b>' + esc(c.name) + '</b>' + tbNow(c) + '</span></button>';
  };
  const say = shown ? (sc.every(x => x === 2) ? "All five. +" + sc.reduce((a, x) => a + x, 0) : "+" + sc.reduce((a, x) => a + x, 0) + " · " + sc.filter(x => x === 2).length + " in the right place")
    : T.sel != null ? "Now tap the club to swap it with" : "Highest first. Tap one, then another, to swap them";
  return b4Page({ title: "Guess the table", ctx, back: "tbAskLeave()", leave: "tbAskLeave()", cls: "tbpage tb-run gt-run", rules: ["gtb", "q"], body:
    '<span hidden data-tbk="gt-' + GT.i + (shown ? "s" : "q") + '"></span>' +
    '<div class="tbseason big">' + tbFlag(L.cc) + '<b>' + esc(tbSeasonName(L, S)) + '</b><small>' + S.n + ' clubs</small></div>' +
    '<div class="tbhi" aria-hidden="true"><span>Highest</span></div>' +
    '<div class="tbrows" role="group" aria-label="Your order, highest first">' + T.order.map(row).join("") + '</div>' +
    '<div class="tbhi lo" aria-hidden="true"><span>Lowest</span></div>' +
    '<div class="tbsay" role="status">' + esc(say) + '</div>' +
    (shown ? tbTableHTML(L, S, T.rows, T.rows, tbSeasonName(L, S) + ", the five") : "") +
    goOn(shown ? b4Btn(GT.i + 1 >= GT.tables.length ? "Full time" : "Next season", "gtNext()", "gold") : b4Btn("Lock it in", "gtLock()", "gold")) });
}
function gtTap(k){
  if(!GT || GT.shown) return;
  audio();
  const T = GT.tables[GT.i], held = T.sel, did = gtSwap(T, k);
  if(did === "swapped") T.sw = [held, k];
  try{ haptic(did === "swapped" ? "tap" : "select"); }catch(e){}
  render();
}
function gtLock(){
  if(!GT || GT.shown) return;
  audio();
  const T = GT.tables[GT.i], sc = gtScore(T.order, T.rows), pts = sc.reduce((a, x) => a + x, 0), all = sc.every(x => x === 2);
  GT.shown = true; T.sel = null; GT.score += pts; if(all) GT.perfect++;
  GT.log.push({ id: T.id, si: T.si, order: T.order.slice(), rows: T.rows.slice(), pts });
  try{ playAdd(GT, progAnswer({ ok: pts >= 6, tier: GT.level, topic: TB_TOPIC[T.id] || "general" })); }catch(e){}
  try{ if(pts >= 6) fb.correct(null); else fb.wrong(null); }catch(e){}
  try{ a11ySay(pts + (pts === 1 ? " point" : " points") + ". " + T.rows.map(ri => tbClub(TB_DATA.L[T.id], TB_DATA.L[T.id].seasons[T.si].t[ri][1]).name).join(", ")); }catch(e){}
  render();
  /* all five: the kit's perfect over the line, inside the app's moment, once the rows have found their places */
  if(all) setTimeout(() => { try{ if(!GT || !GT.shown) return; const m = celebrate(2, { type: "matchWon" }), f = typeof fxk === "function" ? fxk() : null;
    if(m && f) f.celebrate("perfect", { moment: m, at: "#stage .tbsay", sound: false }); }catch(e){} }, typeof moOK === "function" && moOK() ? 900 : 0);
}
function gtNext(){
  if(!GT || !GT.shown) return;
  audio();
  if(GT.i + 1 >= GT.tables.length) return gtFinish();
  GT.i++; GT.shown = false;
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
function gtFinish(){
  if(!GT) return;
  const { level, score, perfect, log } = GT, of = GT.tables.length * GT_CLUBS * 2, s = tablesStore(), R = tbRecord(s, "gtb", level, score);
  tablesSave(s);
  if(GT.xn) try{ playLog({ game: "gtb", xp: GT.xp, score, of, label: tbLevelName(level) + " · " + score + " of " + of }); }catch(e){}
  try{ progSave(progLoad()); }catch(e){}
  try{ tlmEvent("tables_done", { game: "gtb", level, score, n: log.length }); }catch(e){}
  GTD = { level, score, perfect, of, log, best: R.best, before: R.before, xp: GT.xp | 0 };
  GT = null; GTB_VIEW = "done";
  render();
  try{ window.scrollTo(0, 0); }catch(e){}
  if(R.best && score >= 25) try{ celebrate(3, { type: "matchWon" }); }catch(e){}
}
function gtDoneHTML(){
  const D = GTD, s = tablesStore();
  const rows = D.log.map(e => { const L = TB_DATA.L[e.id], S = L.seasons[e.si];
    return '<li class="' + (e.pts === 10 ? "x" : e.pts >= 6 ? "c" : "") + '"><span class="p">' + tbFlag(L.cc) + '</span><span class="n"><b>' + esc(tbSeasonName(L, S)) + '</b><small>' +
      esc(e.rows.map(ri => tbClub(L, S.t[ri][1]).name).join(", ")) + '</small></span><span class="s">+' + e.pts + '</span></li>'; }).join("");
  return b4Page({ title: "Guess the table", ctx: tbLevelName(D.level), back: "tbBack()", cls: "tbpage tb-done", body:
    '<div class="tbscore"><span><b>' + D.score + '</b>of ' + D.of + '</span><span><b>' + D.perfect + '</b>' + (D.perfect === 1 ? "all five" : "all fives") + '</span>' + (D.best ? '<span class="g nb"><b>New</b>best</span>' : '<span class="g"><b>' + tbBest(s, "gtb", D.level) + '</b>best</span>') + '</div>' +
    tbXpLine(D.xp) + tbBestsHTML(s, "gtb", D.level) + '<ol class="tblog">' + rows + '</ol>' +
    '<div class="tbacts">' + b4Btn("Go again", "tbStart('gtb','" + D.level + "')", "gold") + b4Btn("Share", "tbShare('gtb')", "dark") + '</div>' +
    '<div class="tbacts">' + b4Btn("Change level", "tbBack()", "quiet") + b4Btn("Home", "tbClose()", "quiet") + '</div>' });
}

/* ---------- the end cards' parts ---------- */
const tbXpLine = xp => typeof xpLineHTML === "function" ? xpLineHTML(xp) : "";
function tbBestsHTML(s, game, cur){
  return '<div class="tbbests" aria-label="Your best rounds"><small>Best rounds</small>' + TB_LEVELS.map(l => { const r = tbRuns(s, game, l[0]);
    return '<span' + (l[0] === cur ? ' class="on"' : "") + '>' + l[1] + ' <b>' + (r ? tbBest(s, game, l[0]) : "–") + '</b></span>'; }).join("") + '</div>';
}
function tbShareText(game, D){
  if(game === "wf") return "BALL · Where did they finish? " + tbLevelName(D.level) + "\n" + D.score + " of " + D.of + " points, " + D.exact + " exact" +
    "\nA club, a season: where did they finish?\nballquiz.app";
  return "BALL · Guess the table, " + tbLevelName(D.level) + "\n" + D.score + " of " + D.of + " points" + (D.perfect ? ", " + D.perfect + (D.perfect === 1 ? " table" : " tables") + " spot on" : "") +
    "\nFive clubs, one season: put them in order.\nballquiz.app";
}
function tbShare(game){
  audio();
  const D = game === "wf" ? WFD : GTD;
  if(!D) return;
  try{ tlmEvent("share", { what: game }); }catch(e){}
  const text = tbShareText(game, D);
  try{ if(navigator.share) return navigator.share({ title: "BALL", text }).catch(() => {}); }catch(e){}
  try{ navigator.clipboard.writeText(text).then(() => toast("Copied. Send it on."), () => toast("Could not copy", true)); }catch(e){ toast("Could not copy", true); }
}

/* ---------- getting about ---------- */
function tbAskLeave(){
  audio();
  const R = WF_VIEW ? WF : GT;
  if(!R) return tbClose();
  sheet('<h2>Leave the round?</h2><p>' + (R.score ? "Your " + R.score + (R.score === 1 ? " point counts." : " points count.") : "Nothing on the board yet.") + '</p>' +
    '<button class="b4btn gold" onclick="closeSheet()">Keep going</button><button class="b4btn quiet" onclick="tbLeave()">Leave</button>');
}
function tbLeave(){
  audio(); closeSheet();
  if(WF_VIEW && WF) return wfFinish();
  if(GTB_VIEW && GT) return gtFinish();
  tbClose();
}
function tbClose(){
  WF_VIEW = null; GTB_VIEW = null; WF = null; GT = null; WFD = null; GTD = null;
  render();
  try{ feelScrollBack("home"); }catch(e){}
}
function tbBack(){
  audio();
  if(WF_VIEW === "done"){ WFD = null; WF_VIEW = "pick"; render(); return; }
  if(GTB_VIEW === "done"){ GTD = null; GTB_VIEW = "pick"; render(); return; }
  tbClose();
}

/* ---------- the screen ---------- */
function tbRender(st){
  if(WF_VIEW){
    /* something landing while a question is up calls render(): the question stays where it is */
    if(WF_VIEW === "run" && WF && !WF.shown){ try{ if(st.querySelector("[data-tbk='wf-" + WF.i + "q']")){ b6Paper(true); return; } }catch(e){} }
    if(WF_VIEW === "run" && !WF) WF_VIEW = "pick";
    if(WF_VIEW === "done" && !WFD) WF_VIEW = "pick";
    if(WF_VIEW === "pick" && !TB_DATA.index){ tbLoad([]).then(() => { if(WF_VIEW === "pick") render(); }, () => {}); }
    st.innerHTML = WF_VIEW === "run" ? wfRunHTML() : WF_VIEW === "done" ? wfDoneHTML() : tbPickHTML("wf");
    return;
  }
  if(GTB_VIEW === "run" && !GT) GTB_VIEW = "pick";
  if(GTB_VIEW === "done" && !GTD) GTB_VIEW = "pick";
  if(GTB_VIEW === "pick" && !TB_DATA.index){ tbLoad([]).then(() => { if(GTB_VIEW === "pick") render(); }, () => {}); }
  st.innerHTML = GTB_VIEW === "run" ? gtRunHTML() : GTB_VIEW === "done" ? gtDoneHTML() : tbPickHTML("gtb");
}

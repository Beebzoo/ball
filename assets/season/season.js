/* BALL 4 · SEASON MODE: the game (_plans/games-round.md, round 3). A whole league season with your club, a matchday at a time.

   Six divisions in three countries: Eredivisie and Eerste Divisie, Bundesliga and 2. Bundesliga, Pro League and Challenger Pro
   League. Pick one and a club. A matchday is three multiple-choice questions, fifteen seconds each: a right answer is a goal, a
   wrong one gives the other side a chance. Everybody else plays too, and the table is a true table of the lot. Bottom two go down,
   top two of the division below come up, and the next season carries on with the same club. Loaded by index.html (ssnNeed) on the
   first open; the door, the store's load and save and the shelf's line are there, next to Transfer Trail's. A plain script with
   plain globals, like trail.js. Every question earns XP as elsewhere; no Daily link.

   THE SHAPE
     - assets/season/leagues.json: the real 2025/26 tables, read against the app's pools. A side's record there sets its power
       (ssnPower). A side that changed division carries the record of the division it left, so a side coming down is strong in its
       new division and a side coming up is weak in its new one. Reserve sides carry of: their first team.
     - ball4-season (seasonStore, always read fresh): {v, run, done}. done is every finished season, and follows the account as a
       union (assets/sync/sync.js), so a finished season can't be lost on another phone. run is the one season under way:
       {id, seed, land, club, lvl, y, div, top, low, res, live, used}. top and low are who is in the two divisions this season.
     - res is the whole of what you did: one digit a match, the three thirds as bits (1 the first answer right, 2 the second, 4 the
       third). Everything else comes back from {seed, res}: the fixtures, the other results, your opponents' goals, the table. So a
       season is small and two phones draw the same table.
     - Each match has its own generator, seeded by the round and the home side, so the other results don't depend on the order
       anything was worked out in, and an answer can't change a match you aren't in.
     - THE MATCH IN THREE THIRDS. Each answer is one third of the match. Right is your goal, and they get little; wrong and they
       get a chance. Their goals are a Poisson draw per third on a number fixed before you answer (ssnTheirs), so a better answer
       can never get a worse result, and the score moves in front of you as you play. They can score at most once in a third you
       answered right, so three right can't lose. The numbers are in SSN_TUNE, tuned by the Monte Carlo in _tests/season-test.js.
     - live is the matchday under way, saved as each question goes up (open: 1), so leaving on a question you didn't like costs
       that third: it is a miss when you come back. used is every question asked in this run, on the same beat.
     - SN is the question on the screen and SND the last full time; neither is saved.
     - Reserve sides aren't on the picker (they can't go up, which is half the game). They play, finish where they finish, and
       the two promotion places go past them. A reserve side sits out while its first team is in the same division, which is the
       real rule. The table is only ever the sides that are playing.
     - The rules are plain functions (ssnFixtures, ssnTable, ssnMoves, ssnDeal…), so _tests/season-test.js can run them.

   THE FIX ROUND (_plans/fix-solo.md, 4 Dec 2026)
     - The pace: a right answer moves on by itself after SSN_RIGHT_MS; a wrong one waits for a tap, with the answer and the row's
       fact (sub) on the card. The Leave sheet stops the clock and hides the question (ssnHold), and gives both back however it
       closes; leaving costs the question on the screen and nothing else.
     - The questions: two of a matchday's three are about the day's opponent, one about you (ssnWant), from the division's rows
       tagged with the club and the club's own deck where the bank has one (ssnAbout), never a row whose answer names the club
       the card says it is about (ssnGives). No question shape (ssnShape: "Which club finished second in the # Eerste Divisie")
       twice in the last SSN_RECENT questions, as long as there's another (run.tpl).
     - SEASON WITH A MATE (s.mate, the sm* functions at the foot): two players, one phone, a club each in one division and one
       table. A matchday is each player's own fixture in turn behind Derby Duel's cover; when the two clubs meet it's a derby,
       one question a third to both, and a right answer is a goal. */

const SSN_Q = 3, SSN_SECS = 15, SSN_FIRST = 2026, SSN_RIGHT_MS = 1200, SSN_RECENT = 9;
const SSN_LEVELS = [["easy", "Easy", ["easy", "normal"], "Easy and Normal questions"], ["normal", "Normal", ["normal", "hard"], "Normal and Hard questions"], ["hard", "Hard", ["hard", "extreme", "ball"], "Hard, Extreme and Ball"]];
/* base and home: goals a side expects against its equal, and what home is worth, in the matches you aren't in.
   k: how fast a gap in power turns into goals. free: their chance in a third you answered right. miss: what a wrong answer adds.
   you: what your home ground takes off them. edge: k for your matches. */
const SSN_TUNE = { base: 1.32, home: 1.13, k: .024, free: .46, miss: .72, you: 1.14, edge: .028 };

let SSN_DATA = null, SSN_T = {}, SSN_BUSY = 0, SSN_TRIES = 0, SN = null, SND = null, SSN_TIMER = null, SSN_WATCH = null, SSN_PICK = { div: null, club: null };
const SSN_CTX = new Map(), SSN_ROWS = new Map();

/* ---------- the numbers ---------- */
function ssnHash(str){ let h = 0x811c9dc5; str = String(str); for(let i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
function ssnRng(seed){ let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/* a Poisson draw by its inverse, so the same u with a bigger number can never give fewer goals */
function ssnPoisson(l, u){ let k = 0, p = Math.exp(-l), c = p; while(u > c && k < 9){ k++; p *= l / k; c += p; } return k; }

/* ---------- the sides ---------- */
/* one scale for the whole country. A top-flight side's points per game puts it between 50 and about 90, a second-tier side's
   between 35 and 60, so the bottom of the one meets the top of the other, as it does */
function ssnPower(r){
  const ppg = (r.pts + (r.ded || 0)) / r.p;
  return r.tier === 1 ? 50 + 20 * (ppg - .56) : r.tier === 2 ? 24 + 15 * ppg : 14 + 12 * ppg;
}
function ssnUse(d){
  SSN_DATA = d; SSN_T = {};
  for(const D of Object.values(d.divisions)){
    const t = SSN_T[D.land] = SSN_T[D.land] || {};
    for(const r of D.sides) t[r.n] = Object.assign({}, r, { pool: D.pool, pow: ssnPower(r) });
  }
  return d;
}
function ssnLoad(){
  if(SSN_BUSY) return;
  SSN_BUSY = 1;
  fetch("assets/season/leagues.json").then(r => { if(!r.ok) throw new Error("leagues"); return r.json(); })
    .then(d => { ssnUse(d); SSN_BUSY = 0; if(SSN_VIEW) render(); }, () => { SSN_BUSY = 0; toast("That didn’t load. Try again in a moment.", true); });
}
const ssnTeam = (land, n) => (SSN_T[land] || {})[n] || { n, s: null, pow: 45 };   // a side a later pool has dropped still plays its season out
const ssnDiv = k => SSN_DATA.divisions[k];
const ssnLand = run => SSN_DATA.lands[run.land];
const ssnIsTop = run => ssnLand(run).top === run.div;
const ssnListOf = (run, div) => ssnLand(run).top === div ? run.top : run.low;
/* who is playing: a reserve side sits out while its first team is in the division */
const ssnPlaying = (land, list) => list.filter(n => { const o = ssnTeam(land, n).of; return !o || !list.includes(o); });
const ssnYear = y => y + "/" + String((y + 1) % 100).padStart(2, "0");
const ssnOrd = n => { const t = n % 100, u = n % 10; return n + (t > 10 && t < 14 ? "th" : u === 1 ? "st" : u === 2 ? "nd" : u === 3 ? "rd" : "th"); };

/* ---------- the fixtures ---------- */
/* THE ROUND ROBIN, by the circle: one side stands still, the rest turn. An odd division has a bye, which is the null. The return
   round is the first one mirrored, so everybody has met everybody home and away */
function ssnFixtures(sides, seed){
  const rnd = ssnRng(seed), list = sides.slice();
  for(let i = list.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  if(list.length % 2) list.push(null);
  const n = list.length, half = [];
  let ring = list.slice(1);
  for(let r = 0; r < n - 1; r++){
    const a = [list[0]].concat(ring), round = [];
    for(let i = 0; i < n / 2; i++){
      const x = a[i], y = a[n - 1 - i];
      if(x === null || y === null) continue;
      /* a side moves one place along the ring each round, so home by the place's parity gives everybody turn and turn about */
      round.push((i === 0 ? r % 2 === 0 : i % 2 === 0) ? [x, y] : [y, x]);
    }
    half.push(round);
    ring = [ring[ring.length - 1]].concat(ring.slice(0, -1));
  }
  return half.concat(half.map(rd => rd.map(m => [m[1], m[0]])));
}
/* A SEASON OF ONE DIVISION, worked out from the seed: the sides, this season's form (a side is a few points up or down on last
   season's table, so no two seasons are the same), the fixtures and which of them are yours. Kept while the same run asks again */
function ssnCtx(run, div){
  div = div || run.div;
  const list = ssnListOf(run, div), club = div === run.div ? run.club : null, key = [run.seed, run.y, div, club, list.join()].join("|");
  if(SSN_CTX.has(key)) return SSN_CTX.get(key);
  const sides = ssnPlaying(run.land, list), seed = ssnHash(run.seed + ":" + run.y + ":" + div), pow = {};
  for(const n of sides){ const r = ssnRng(ssnHash(run.seed + ":" + run.y + ":" + n)); pow[n] = ssnTeam(run.land, n).pow + (r() + r() - 1) * 6; }
  const rounds = ssnFixtures(sides, seed), mine = [], at = {};
  rounds.forEach((rd, i) => rd.forEach(m => { if(m[0] === club || m[1] === club){ at[i] = mine.length; mine.push({ round: i, home: m[0] === club, opp: m[0] === club ? m[1] : m[0] }); } }));
  const ctx = { div, land: run.land, club, seed, sides, pow, rounds, mine, at, memo: {} };
  if(SSN_CTX.size > 12) SSN_CTX.clear();
  SSN_CTX.set(key, ctx);
  return ctx;
}

/* ---------- a match ---------- */
/* a match you aren't in: two Poisson draws, the gap in power and the home ground */
function ssnAiScore(ctx, r, m){
  const k = r + ":" + m[0];
  if(ctx.memo[k]) return ctx.memo[k];
  const T = SSN_TUNE, d = ctx.pow[m[0]] - ctx.pow[m[1]], rnd = ssnRng(ssnHash(ctx.seed + ":" + r + ":" + m[0]));
  return ctx.memo[k] = [ssnPoisson(T.base * T.home * Math.exp(T.k * d), rnd()), ssnPoisson(T.base / T.home * Math.exp(-T.k * d), rnd())];
}
/* THEIR GOALS IN ONE THIRD OF YOUR MATCH. u is the third's own draw, fixed before you answer; your answer only sets the number it
   is read against, so a right answer never leaves you worse off than a wrong one would have */
function ssnTheirs(ctx, m, i, right){
  const T = SSN_TUNE, u = ssnRng(ssnHash(ctx.seed + ":" + m.round + ":" + i + ":them"))();
  const l = (right ? T.free : T.free + T.miss) * Math.exp(T.edge * (ctx.pow[m.opp] - ctx.pow[ctx.club])) * (m.home ? 1 / T.you : T.you);
  return Math.min(right ? 1 : 2, ssnPoisson(l, u));
}
const ssnBit = (pat, i) => !!(pat & (1 << i));
const ssnRights = pat => ssnBit(pat, 0) + ssnBit(pat, 1) + ssnBit(pat, 2);
function ssnYours(ctx, m, pat){
  let gf = 0, ga = 0;
  for(let i = 0; i < SSN_Q; i++){ const ok = ssnBit(pat, i); if(ok) gf++; ga += ssnTheirs(ctx, m, i, ok); }
  return { gf, ga };
}
/* the match as it reads: every goal with its minute and, once the squads are in, who got it */
function ssnScorer(side, u){
  try{
    const xi = ((TEAMS[side.pool] || {})[side.n] || {}).xi;
    if(!xi || !xi.length) return "";
    const w = p => p.pos === "FW" ? 6 : p.pos === "MF" ? 3 : p.pos === "DF" ? 1 : 0;
    let left = u * xi.reduce((a, p) => a + w(p), 0);
    for(const p of xi){ left -= w(p); if(left < 0) return String(p.n).split("|")[0]; }
  }catch(e){}
  return "";
}
function ssnEvents(ctx, m, pat, upto){
  const out = [];
  for(let i = 0; i < (upto == null ? SSN_Q : upto); i++){
    const ok = ssnBit(pat, i), rnd = ssnRng(ssnHash(ctx.seed + ":" + m.round + ":" + i + ":when")), min = () => i * 30 + 1 + Math.floor(rnd() * 30);
    if(ok) out.push({ min: min(), you: true, third: i, who: ssnScorer(ssnTeam(ctx.land, ctx.club), rnd()) });
    for(let g = ssnTheirs(ctx, m, i, ok); g > 0; g--) out.push({ min: min(), you: false, third: i, who: ssnScorer(ssnTeam(ctx.land, m.opp), rnd()) });
  }
  return out.sort((a, b) => a.min - b.min);
}

/* ---------- the table ---------- */
/* the rounds that are over: everything before your next match, byes and all */
const ssnRoundsDone = (ctx, res) => !ctx.club ? ctx.rounds.length : res.length >= ctx.mine.length ? ctx.rounds.length : ctx.mine[res.length].round;
/* points, goal difference, goals scored, then the alphabet, so two phones can't disagree. score(r, m) is a match's
   [home, away], or null for one not played yet; one season's table and the mate season's both come through here */
function ssnTally(ctx, end, score){
  const t = {};
  for(const n of ctx.sides) t[n] = { n, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  const put = (a, f, g) => { const x = t[a]; x.p++; x.gf += f; x.ga += g; if(f > g){ x.w++; x.pts += 3; } else if(f === g){ x.d++; x.pts++; } else x.l++; };
  for(let r = 0; r < end; r++) for(const m of ctx.rounds[r]){
    const g = score(r, m);
    if(g){ put(m[0], g[0], g[1]); put(m[1], g[1], g[0]); }
  }
  return Object.values(t).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || (a.n < b.n ? -1 : 1));
}
function ssnTable(ctx, res, upto){
  res = res || "";
  return ssnTally(ctx, upto == null ? ssnRoundsDone(ctx, res) : upto, (r, m) => {
    if(!(ctx.club && (m[0] === ctx.club || m[1] === ctx.club))) return ssnAiScore(ctx, r, m);
    const k = ctx.at[r];
    if(k >= res.length) return null;
    const y = ssnYours(ctx, ctx.mine[k], +res[k]);
    return ctx.mine[k].home ? [y.gf, y.ga] : [y.ga, y.gf];
  });
}
const ssnRank = (t, club) => t.findIndex(r => r.n === club) + 1;

/* ---------- the end of a season ---------- */
const ssnOver = run => run.res.length >= ssnCtx(run).mine.length;
/* BOTTOM TWO GO DOWN, TOP TWO OF THE DIVISION BELOW COME UP. The other division's table comes from the seed too, so the right sides
   swap. The promotion places go past a reserve side */
function ssnMoves(run){
  const L = ssnLand(run), tt = ssnTable(ssnCtx(run, L.top), run.div === L.top ? run.res : ""), tl = ssnTable(ssnCtx(run, L.low), run.div === L.low ? run.res : "");
  return { tt, tl, down: tt.slice(-2).map(r => r.n), up: ssnCanRise(run.land, tl).slice(0, 2).map(r => r.n) };
}
const ssnCanRise = (land, rows) => rows.filter(r => !ssnTeam(land, r.n).of);
function ssnNextLists(run, M){
  M = M || ssnMoves(run);
  const top = run.top.filter(n => !M.down.includes(n)).concat(M.up), low = run.low.filter(n => !M.up.includes(n)).concat(M.down), L = ssnLand(run);
  return { top, low, div: top.includes(run.club) ? L.top : L.low };
}
function ssnRecord(run){
  const t = ssnTable(ssnCtx(run), run.res), i = t.findIndex(r => r.n === run.club), me = t[i], M = ssnMoves(run);
  return { id: run.id + ":" + run.y, run: run.id, y: run.y, club: run.club, land: run.land, div: run.div, pos: i + 1, of: t.length, p: me.p, w: me.w, d: me.d, l: me.l, gf: me.gf, ga: me.ga, pts: me.pts,
    lvl: run.lvl, mv: M.up.includes(run.club) ? "up" : M.down.includes(run.club) ? "down" : "", t: Date.now() };
}
/* a finished season goes in the book once, whichever way the phone got here. A league title goes on the Locker's shelf */
function ssnFile(s){
  const run = s.run, id = run.id + ":" + run.y;
  s.done = s.done || [];
  let rec = s.done.find(d => d.id === id);
  if(rec) return rec;
  rec = ssnRecord(run); s.done.push(rec);
  if(rec.pos === 1) try{ progTrophy("season", rec.div, ssnDiv(rec.div).name + " champions", "gold", true); }catch(e){}
  try{ tlmEvent("season_done", { div: rec.div, pos: rec.pos, pts: rec.pts, lvl: rec.lvl }); }catch(e){}
  return rec;
}
const ssnNewRun = (div, club, lvl, seed, id) => { const D = ssnDiv(div), L = SSN_DATA.lands[D.land], names = k => ssnDiv(k).sides.map(r => r.n);
  return { id: id || Date.now(), seed: seed == null ? Math.floor(Math.random() * 4294967296) : seed, land: D.land, club, lvl, y: SSN_FIRST, div, top: names(L.top), low: names(L.low), res: "", live: null, used: [], tpl: [] }; };

/* ---------- the questions ---------- */
const ssnId = r => r.id || r.q;
/* a level of one deck, end to end, with four options. Kept per deck object, so a re-tier that lands later is seen */
function ssnRowsOf(quiz, lvl){
  const deck = DECKS[quiz + "-mc"], k = quiz + "|" + lvl, c = SSN_ROWS.get(k);
  if(c && c.deck === deck) return c.rows;
  const tiers = (SSN_LEVELS.find(l => l[0] === lvl) || SSN_LEVELS[1])[2], rows = [];
  for(const t of tiers) for(const r of (deck && deck[t]) || []) if(Array.isArray(r.o) && r.o.length === 4 && r.k != null) rows.push(r);
  if(deck) SSN_ROWS.set(k, { deck, rows });
  return rows;
}
/* the division's own deck first, then the country's other one: a thin division tops up from its top flight, and the top flight
   gets the second tier's questions when it has been through its own */
function ssnDecks(run){
  const L = ssnLand(run), other = run.div === L.top ? L.low : L.top;
  return [run.div, other].map(d => ssnRowsOf(ssnDiv(d).quiz, run.lvl));
}
/* A QUESTION'S SHAPE: its words with the years, numbers, places ("second") and names taken out, so "Which club came up through the
   Eerste Divisie play-offs in 2020-21?" and the same in 2023-24 are one shape. Kept as a hash (run.tpl), a number a question */
function ssnShape(q){
  const w = String(q).replace(/\d[\d\-–\/.,]*/g, "#").split(/\s+/);
  return w.map((t, i) => i && /^[A-ZÀ-Þ]/.test(t) && !/[.?!:]$/.test(w[i - 1]) ? "X" : t.toLowerCase()).join(" ")
    .replace(/\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last|fewest|most)\b/g, "#")
    .replace(/[^a-z#X ]+/g, " ").replace(/X(\s+X)+/g, "X").replace(/\s+/g, " ").trim();
}
const ssnTpl = q => ssnHash(ssnShape(q));
/* NEXT QUESTION. want: a club the question should be about (your opponent, your club), when one is left: o.about is that club's
   pool (ssnAbout), else the decks' rows tagged with it. Then anything left in the decks, in order. Never a question this run has
   asked, never two with the same answer in a matchday, since one gives the other away, and never a shape asked lately (o.tpl, a Set
   of ssnTpl) while there's another. own: look for want in the first deck only. A top flight has plenty of its own and only goes
   next door when it has run out. A question about want comes back as a copy with about: want */
function ssnDeal(decks, used, want, taken, rnd, own, o){
  rnd = rnd || Math.random; o = o || {};
  const seen = new Set(used), answers = new Set((taken || []).map(a => String(a).toLowerCase())), tpl = o.tpl && o.tpl.size ? o.tpl : null;
  const ok = r => !seen.has(ssnId(r)) && !answers.has(String(r.a).toLowerCase()) && !(tpl && tpl.has(ssnTpl(r.q)));
  const pick = list => list[Math.floor(rnd() * list.length)];
  if(want){
    const pool = (o.about || [].concat(...(own ? decks.slice(0, 1) : decks).map(rows => rows.filter(r => r.club === want)))).filter(ok);
    if(pool.length) return Object.assign({}, pick(pool), { about: want });
  }
  for(const rows of decks){ const f = rows.filter(ok); if(f.length) return pick(f); }
  return tpl ? ssnDeal(decks, used, want, taken, rnd, own, Object.assign({}, o, { tpl: null })) : null;
}
/* THE THREE SLOTS OF A MATCHDAY: the day's opponent, you, the opponent again. A reserve side's questions are its first team's, so
   those aren't "about" it, and its slot is open */
function ssnWant(ctx, m, i){
  const side = n => { const t = ssnTeam(ctx.land, n); return t.of ? null : t.s; };
  return i === 1 ? side(ctx.club) : side(m.opp);
}
/* a club's own deck, where the bank has one (index.html's QUIZZES, in the bank's spelling) */
const ssnClubQuiz = s => { try{ const b = s && bankClub(s); return b && QUIZZES["club-" + b[0]] ? "club-" + b[0] : null; }catch(e){ return null; } };
/* every way a club is called: the division's name, the bank's, its identity's name and code */
function ssnCalled(land, s){
  const out = [];
  try{ for(const n of Object.keys(SSN_T[land] || {})) if(SSN_T[land][n].s === s && !SSN_T[land][n].of) out.push(n); }catch(e){}
  try{ const b = bankClub(s); if(b) out.push(b[1]); }catch(e){}
  try{ const c = clubOf(s) || {}; if(c.name) out.push(c.name); if(c.code) out.push(c.code); }catch(e){}
  return out;
}
const ssnFold = t => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
/* THE CARD SAYS "ABOUT MVV", so a row answers itself when its answer says that club and no wrong option says it too (Derby Duel's
   dbyGives): "Which club won the 2016-17 Eerste Divisie?" with VVV-Venlo on the card isn't asked about VVV */
function ssnGives(r, names){
  const has = (h, w) => (" " + h + " ").includes(" " + w + " "), says = (t, w) => { const a = ssnFold(t); return !!a && !!w && (has(a, w) || has(w, a)); };
  return [].concat(names).map(ssnFold).filter(Boolean).some(w => says(r.o[r.k], w) && !r.o.some((t, i) => i !== r.k && says(t, w)));
}
/* WHAT A MATCHDAY CAN ASK ABOUT A CLUB: the division's rows tagged with it (the first deck only, for a top flight), then its own deck
   at the run's level once that has come in; never one that answers itself */
function ssnAbout(run, decks, s, own){
  if(!s) return [];
  const names = ssnCalled(run.land, s), q = ssnClubQuiz(s), seen = new Set(), out = [];
  const add = r => { const id = ssnId(r); if(seen.has(id) || ssnGives(r, names)) return; seen.add(id); out.push(r); };
  for(const rows of own ? decks.slice(0, 1) : decks) for(const r of rows) if(r.club === s) add(r);
  if(q) for(const r of ssnRowsOf(q, run.lvl)) add(r);
  return out;
}
const ssnDecksIn = run => { const L = ssnLand(run); return [L.top, L.low].every(d => DECKS[ssnDiv(d).quiz + "-mc"]); };
/* the clubs the next matchdays are about: yours and your next two opponents (a mate season's: both players') */
function ssnSoon(run){
  const out = [], side = n => { const t = ssnTeam(run.land, n); return t.of ? null : t.s; };
  if(run.clubs){ const C = smCtx(run); run.clubs.forEach((c, p) => { out.push(side(c)); for(const m of C.mine[p].filter(x => x.round >= run.r).slice(0, 2)) out.push(side(m.opp)); }); }
  else { const c = ssnCtx(run); out.push(side(run.club)); for(const m of c.mine.slice(run.res.length, run.res.length + 2)) out.push(side(m.opp)); }
  return out.filter(Boolean);
}
function ssnAskDecks(run){
  const L = ssnLand(run);
  for(const d of [L.top, L.low]){ needQuiz(ssnDiv(d).quiz); needPool(ssnDiv(d).pool); }
  try{ for(const s of ssnSoon(run)){ const q = ssnClubQuiz(s); if(q) needQuiz(q); } }catch(e){}
}

/* ---------- the pieces ---------- */
const SSN_BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
/* the table has twenty of these: what isn't drawn yet is filled in a slice per frame, so the page comes up at once */
function ssnPatch(slug, w){
  const px = w <= 20 ? 60 : w <= 40 ? 120 : w * 3, ready = !slug || crestCache.has(slug + "|patch|" + px), url = ready && slug ? crestURL(slug, "patch", px) : null;
  return '<img class="snp" width="' + w + '" height="' + Math.round(w * 7 / 6) + '" alt="" src="' + (url || SSN_BLANK) + '"' + (ready ? "" : ' data-snp="' + slug + '" data-px="' + px + '"') + '>';
}
function ssnFill(){
  let list; try{ list = [...document.querySelectorAll("img[data-snp]")]; }catch(e){ return; }
  const step = () => {
    const end = performance.now() + 9;
    while(list.length && performance.now() < end){ const im = list.shift(), u = crestURL(im.getAttribute("data-snp"), "patch", +im.getAttribute("data-px")); if(u) im.src = u; im.removeAttribute("data-snp"); }
    if(list.length) requestAnimationFrame(step);
  };
  step();
}
const ssnPatchOf = (land, n, w) => ssnPatch(ssnTeam(land, n).s, w);
const ssnFlag = (land, n) => { const s = ssnTeam(land, n).s; return s ? crestURL(s, "patch", 120) : null; };
/* a reserve side by its name, short: JAZ and JUT mean nothing to anyone, "Jong AZ" and "Jong Utrecht" do (the fix round) */
const ssnReserve = n => String(n).replace(/^Jong (FC|KAA) /, "Jong ");
const ssnCode = (land, n) => { const t = ssnTeam(land, n); if(t.of) return ssnReserve(n); return ((TEAMS[t.pool] || {})[n] || {}).abbr || (clubOf(t.s) || {}).code || n.slice(0, 3).toUpperCase(); };
/* look/standings2: a side's three letters in the table (stdHTML's codes): its league file's abbr or its identity's code,
   never letters cut from the name (a side with neither keeps its name). A reserve side keeps its name */
const ssnTableCode = (land, n) => { const t = ssnTeam(land, n); if(t.of) return ""; return ((TEAMS[t.pool] || {})[n] || {}).abbr || (clubOf(t.s) || {}).code || ""; };
const ssnPt = n => n + (n === 1 ? " pt" : " pts");
const ssnDivName = k => ssnDiv(k).short || ssnDiv(k).name;
const ssnColor = (land, n) => { const c = clubOf(ssnTeam(land, n).s) || {}; return (c.c1 === "#ffffff" ? c.c2 : c.c1) || "#123D24"; };
const ssnRule = run => { const L = ssnLand(run), top = ssnDiv(L.top).name, low = ssnDiv(L.low).name;
  return ssnIsTop(run) ? "Bottom two go down. Top two of the " + low + " come up." : "Top two go up to the " + top + ". Bottom two of the " + top + " come down." + (ssnDiv(run.div).sides.some(r => r.of) ? " Reserve sides can’t go up." : ""); };
/* a result, from your side: W, D or L */
const ssnWDL = y => y.gf > y.ga ? "w" : y.gf < y.ga ? "l" : "d";
function ssnForm(ctx, res, n){
  const out = [];
  for(let k = Math.max(0, res.length - (n || 5)); k < res.length; k++){ const y = ssnYours(ctx, ctx.mine[k], +res[k]), r = ssnWDL(y); out.push('<i class="' + r + '">' + r.toUpperCase() + '</i>'); }
  return '<span class="snform">' + out.join("") + '</span>';
}
const ssnScoreLine = (ctx, m, y) => { const h = m.home ? ctx.club : m.opp, a = m.home ? m.opp : ctx.club; return esc(h) + " " + (m.home ? y.gf : y.ga) + "–" + (m.home ? y.ga : y.gf) + " " + esc(a); };
/* THE TABLE (look/mls round 3: MLS's standings, stdHTML in index.html): the place, the patch, the club, then Pts
   and sideways P W D L GD. The champions and the promotion places in MLS's slate, the drop in grey, a dashed line
   where a zone ends; your club the quiet white lift. o.around: only the five rows around that place */
const SSN_Z = { ch: { label: "Champions", c: "top", s: 1 }, up: { label: "Promotion", c: "top", s: 1 }, dn: { label: "Relegation", c: "down", s: 1 } };
function ssnTableHTML(ctx, rows, run, o){
  o = o || {};
  const top = ssnIsTop(run), ups = new Set(ssnCanRise(ctx.land, rows).slice(0, 2).map(r => r.n)), n = rows.length;
  const zone = (r, i) => !rows[0].p ? "" : top ? (i === 0 ? "ch" : i >= n - 2 ? "dn" : "") : (ups.has(r.n) ? "up" : "");
  const shown = o.around != null ? rows.map((r, i) => [r, i]).filter(x => Math.abs(x[1] - Math.max(2, Math.min(n - 3, o.around))) <= 2) : rows.map((r, i) => [r, i]);
  const gd = r => { const v = r.gf - r.ga; return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v); };
  /* o.who: a mate season's two clubs, {club: player}: both rows lit, each with its player's name under it */
  const who = o.who || null, mine = n => who ? who[n] != null : n === ctx.club;
  return stdHTML({ label: "The table", key: "ssn:" + (o.around != null ? "around" : SSN_VIEW), cls: "sntable", head: "Club", pin: "crest", nameW: 132, zones: SSN_Z,
    cols: [{ k: "pts", h: "Pts", b: true, w: 50, a: "points" }, { k: "p", h: "P", w: 44, a: "played" }, { k: "w", h: "W", w: 44, a: "won" }, { k: "d", h: "D", w: 44, a: "drawn" },
      { k: "l", h: "L", w: 44, a: "lost" }, { k: "gd", h: "GD", w: 52, a: "goal difference" }],
    rows: shown.map(([r, i]) => ({ pos: i + 1, crest: ssnPatchOf(ctx.land, r.n, 36), name: esc(ssnReserve(r.n)), code: ssnTableCode(ctx.land, r.n), me: mine(r.n), zone: zone(r, i),
      sub: who && who[r.n] != null ? esc(who[r.n]) : "", vals: { pts: r.pts, p: r.p, w: r.w, d: r.d, l: r.l, gd: gd(r) } })) });
}
/* a side for b4Score: its code, its patch, its club's colours (clubColours through the slug; the kit's colour when there is none) */
const ssnSide = (land, n) => ({ name: n, short: ssnCode(land, n), club: ssnTeam(land, n).s || null, color: ssnColor(land, n), flag: ssnFlag(land, n) });
/* THE MATCH HEADER (the MLS look): b4Score's, the home side on the left; the pill says which question of the three it is. The
   score that just moved pops (data-pop: you, them, both; data-me: which side is yours) */
function ssnBoard(ctx, m, gf, ga, pop, label){
  const h = m.home ? ctx.club : m.opp, a = m.home ? m.opp : ctx.club, gh = m.home ? gf : ga, ga2 = m.home ? ga : gf, you = m.home ? 0 : 1;
  return '<div class="snsb" data-me="' + you + '"' + (pop ? ' data-pop="' + pop + '"' : "") + '>' +
    b4Score({ home: ssnSide(ctx.land, h), away: ssnSide(ctx.land, a), score: [gh, ga2], label: label || "" }) + '</div>';
}

/* ---------- the picker ---------- */
function ssnFav(){
  let f = null;
  try{ f = (acctLocal().fav || {}).club; }catch(e){}
  if(!f) try{ f = (mine().fav || {}).club; }catch(e){}
  if(!f) return null;
  for(const k of Object.keys(SSN_DATA.divisions)){ const D = ssnDiv(k), r = D.sides.find(x => x.s === f && !x.of); if(r) return { div: k, n: r.n, s: r.s }; }
  return null;
}
/* THE SIDES ON OFFER, in the order their lines read (the fix round: Vitesse's "15th" came seventh, by a power that adds back its
   twelve points): your club first, then the sides that came down, then last season's table, then the sides that came up, each
   by where it finished */
const ssnCame = (r, div) => r.in === div ? 1 : r.tier === 1 ? 0 : 2;
function ssnPickable(div){
  const D = ssnDiv(div), fav = ssnFav(), land = D.land;
  return D.sides.filter(r => !r.of).map(r => ssnTeam(land, r.n)).sort((a, b) => ((b.n === (fav && fav.n)) - (a.n === (fav && fav.n))) || ssnCame(a, div) - ssnCame(b, div) || a.pos - b.pos || b.pow - a.pow);
}
function ssnPickHTML(){
  const fav = ssnFav(), lands = Object.keys(SSN_DATA.lands).sort((a, b) => ((fav && ssnDiv(fav.div).land === b) ? 1 : 0) - ((fav && ssnDiv(fav.div).land === a) ? 1 : 0));
  const tile = k => { const D = ssnDiv(k); return '<button class="snlg" onclick="ssnPickDiv(\'' + k + '\')">' + compBadge(D.quiz, 46) + '<span><b>' + esc(D.name) + '</b><small>' + D.sides.length + ' clubs</small></span></button>'; };
  const hero = fav ? '<button class="snhero" style="--cg:' + clubColours(fav.s).glow + '" onclick="ssnPickFav()">' + ssnPatch(fav.s, 58) + '<span><small>Your club</small><b>' + esc(fav.n) + '</b><em>' + esc(ssnDiv(fav.div).name) + '</em></span><i aria-hidden="true">›</i></button>' : "";
  return b4Page({ title: "Season", ctx: "Pick your league", back: "ssnBack()", cls: "snpage sn-pick", rules: ["season", "pick"], body: ssnModeHTML(false) +
    '<p class="snlead">A whole season with your club. The real table, promotion and relegation, three questions a matchday.</p>' + hero +
    lands.map(l => { const L = SSN_DATA.lands[l]; return '<div class="b6hdr snh">' + esc(L.name) + '</div><div class="snlgs">' + tile(L.top) + tile(L.low) + '</div>'; }).join("") });
}
function ssnClubHTML(){
  const D = ssnDiv(SSN_PICK.div), fav = ssnFav(), res = D.sides.filter(r => r.of);
  const was = r => r.in === SSN_PICK.div ? ssnOrd(r.pos) + " in " + SSN_DATA.table : r.tier === 1 ? "Came down" : "Came up";
  const tile = (r, i) => '<button class="sntile' + (fav && fav.n === r.n ? " fav" : "") + '" onclick="ssnPickClub(' + i + ')">' + ssnPatch(r.s, 34) + '<span><b>' + esc(r.n) + '</b><small>' + esc(was(r)) + '</small></span></button>';
  return b4Page({ title: "Season", ctx: ssnDivName(SSN_PICK.div) + " · pick your club", back: "ssnBack()", cls: "snpage sn-club", body:
    '<div class="sngrid">' + ssnPickable(SSN_PICK.div).map(tile).join("") + '</div>' +
    (res.length ? '<p class="snsmall">Reserve sides play but can’t go up, so they aren’t on the list.</p>' : "") });
}
function ssnLevelHTML(){
  const D = ssnDiv(SSN_PICK.div), r = ssnTeam(D.land, SSN_PICK.club), n = ssnPlaying(D.land, D.sides.map(x => x.n)).length, rounds = n % 2 ? n * 2 : (n - 1) * 2;
  const card = l => '<button class="snlvl" onclick="ssnStart(\'' + l[0] + '\')"><b>' + l[1] + '</b><small>' + esc(l[3]) + '</small></button>';
  return b4Page({ title: "Season", ctx: r.n, back: "ssnBack()", cls: "snpage sn-level", body:
    '<div class="snwho">' + ssnPatch(r.s, 62) + '<b>' + esc(r.n) + '</b><small>' + esc(D.name) + ' ' + ssnYear(SSN_FIRST) + '</small></div>' +
    '<div class="snrec three"><span><b>' + rounds + '</b>matchdays</span><span><b>' + SSN_Q + '</b>questions each</span><span><b>' + SSN_SECS + '</b>seconds each</span></div>' +
    '<p class="snlead">How hard should the questions be? It stays that way for the whole run.</p>' + SSN_LEVELS.map(card).join("") });
}

/* THE MODE (the fix round): on your own or with a mate, a choice on the game's own first screen, remembered (s.mode) */
const ssnModeHTML = mate => '<div class="b6seg b6ans snmode" role="group" aria-label="Who’s playing">' +
  '<button aria-pressed="' + !mate + '" onclick="ssnMode(\'solo\')">On my own</button><button aria-pressed="' + !!mate + '" onclick="ssnMode(\'mate\')">With a mate</button></div>';
function ssnMode(m){
  audio();
  try{ haptic("select"); }catch(e){}
  const s = seasonStore(); s.mode = m === "mate" ? "mate" : "solo"; seasonSave(s);
  SSN_VIEW = s.mode === "mate" ? (s.mate ? "mhub" : "mset") : (s.run ? "hub" : "pick");
  render(); ssnTop();
}

/* ---------- the hub ---------- */
function ssnHubHTML(){
  const s = seasonStore(), run = s.run, ctx = ssnCtx(run), res = run.res, k = res.length, m = ctx.mine[k], D = ssnDiv(run.div), t = ssnTable(ctx, res), last = k ? ctx.mine[k - 1] : null;
  const ready = ssnDecksIn(run), md = m.round + 1, live = run.live;
  const label = live ? "Carry on matchday " + md : "Play matchday " + md;
  const now = live ? ssnYoursSoFar(ctx, m, live) : null, you = ssnRank(t, run.club);
  const cp = clubPair(ssnTeam(ctx.land, run.club).s, ssnTeam(ctx.land, m.opp).s);
  const fix = '<div class="snnext" style="--hg:' + cp[0].glow + ';--ag:' + cp[1].glow + '"><div class="snnk"><span>Matchday ' + md + ' of ' + ctx.rounds.length + '</span><span>' + (m.home ? "Home" : "Away") + '</span></div>' +
    '<div class="snnm"><span class="me">' + ssnPatchOf(ctx.land, run.club, 52) + '<b>' + esc(run.club) + '</b></span><em' + (now ? ' class="sc"' : "") + '>' + (now ? now.gf + "–" + now.ga : "v") + '</em><span>' + ssnPatchOf(ctx.land, m.opp, 52) + '<b>' + esc(m.opp) + '</b></span></div>' +
    '<div class="snnf">' + (k ? '<span class="snlast">' + ssnScoreLine(ctx, last, ssnYours(ctx, last, +res[k - 1])) + '</span>' + ssnForm(ctx, res) : '<span class="snlast">First match of the season. Three right can’t lose.</span>') + '</div></div>';
  return b4Page({ title: run.club, ctx: ssnDivName(run.div) + " " + ssnYear(run.y) + (k ? " · " + ssnOrd(you) : ""), back: "ssnClose()", cls: "snpage sn-hub", glow: [cp[0].glow], rules: ["season", "hub"], body:
    ssnModeHTML(false) + fix + (ready ? b4Btn(label, "ssnPlay()", "gold") : '<button class="b4btn gold" disabled>Loading the questions…</button>') +
    '<div class="b6hdr snh">' + (k ? "The table" : "Everybody starts on nothing") + '</div>' + ssnTableHTML(ctx, t, run) + ssnKey(run) +
    b4Btn("Your seasons", "ssnBook()", "dark") + b4Btn("Start over with another club", "ssnAskOver()", "quiet") });
}
const ssnKey = run => '<p class="snsmall key">' + esc(ssnRule(run)) + '</p>';
/* how a matchday you left stands */
function ssnYoursSoFar(ctx, m, live){
  let gf = 0, ga = 0;
  for(let i = 0; i < live.k; i++){ const ok = ssnBit(live.p, i); if(ok) gf++; ga += ssnTheirs(ctx, m, i, ok); }
  return { gf, ga };
}
function ssnAskOver(){
  audio();
  const s = seasonStore(), run = s.run;
  sheet('<h2>Start over?</h2><p>' + esc(run.club) + '’s ' + ssnYear(run.y) + ' season stops here and can’t be picked up again. Finished seasons stay in your history.</p>' +
    '<button class="b4btn gold" onclick="closeSheet()">Keep this season</button><button class="b4btn quiet" onclick="ssnOverGo()">Start over</button>');
}
function ssnOverGo(){ audio(); closeSheet(); SSN_PICK = { div: null, club: null }; SSN_VIEW = "pick"; render(); ssnTop(); }

/* ---------- the matchday ---------- */
function ssnPlay(){
  audio();
  const s = seasonStore(), run = s.run;
  if(!run || !SSN_DATA) return;
  /* fun round fix: the questions still on their way took a second tap ("Play matchday N" twice); now the tap waits for them,
     four seconds at most, and goes on by itself */
  if(!ssnDecksIn(run)){
    ssnAskDecks(run);
    const n = (ssnPlay._n = (ssnPlay._n || 0) + 1);
    if(n === 1) toast("The questions are on their way…");
    if(n <= 20) return void setTimeout(() => { if(SSN_VIEW && SSN_VIEW !== "play" && seasonStore().run) ssnPlay(); else ssnPlay._n = 0; }, 200);
    ssnPlay._n = 0;
    return toast("Those questions didn't load. Check the connection and try again.", true);
  }
  ssnPlay._n = 0;
  const ctx = ssnCtx(run), m = ctx.mine[run.res.length];
  if(!m) return render();
  run.live = run.live || { k: 0, p: 0, open: 0, asked: [] };
  /* you left on a question: that third is a miss */
  if(run.live.open){ run.live.k++; run.live.open = 0; }
  try{ wakeLock(); }catch(e){}
  SN = { ctx, m, y: run.y, q: null, shown: false, pick: null, say: "", pop: null, left: SSN_SECS };
  seasonSave(s);
  SSN_VIEW = "play";
  if(run.live.k >= SSN_Q) return ssnWhistle();
  ssnAsk();
}
/* ONE QUESTION FOR A SLOT, for a solo run or a mate season (run.used, run.tpl and the matchday's answers taken): about want where
   it can be, the decks going round again once they have run out. On the run before it goes up */
function ssnPick(run, want, taken){
  const decks = ssnDecks(run), top = ssnIsTop(run), o = { about: want ? ssnAbout(run, decks, want, top) : null, tpl: new Set(run.tpl || []) };
  let Q = ssnDeal(decks, run.used, want, taken, null, top, o);
  if(!Q){ run.used = []; Q = ssnDeal(decks, run.used, want, taken, null, top, o) || ssnDeal(decks, run.used, null, []); }   // the decks have run out: round again
  if(!Q) return null;
  run.used.push(ssnId(Q)); taken.push(Q.a);
  run.tpl = (run.tpl || []).concat(ssnTpl(Q.q)).slice(-SSN_RECENT);
  return Q;
}
/* the next third: a question dealt and on the save before you see it */
function ssnAsk(){
  const s = seasonStore(), run = s.run, ctx = SN.ctx, i = run.live.k, want = ssnWant(ctx, SN.m, i);
  const Q = ssnPick(run, want, run.live.asked);
  if(!Q) return toast("We’re short of questions here. Try another level.", true);
  run.live.open = 1;
  seasonSave(s);
  const y = ssnYoursSoFar(ctx, SN.m, run.live);
  Object.assign(SN, { q: Q, i, shown: false, ok: false, pick: null, say: "", pop: null, left: SSN_SECS, gf: y.gf, ga: y.ga, pat: run.live.p, hold: null,
    about: Q.about ? (Q.about === ssnTeam(ctx.land, run.club).s ? run.club : SN.m.opp) : null });
  render();
  ssnTop();
  startTimer(SSN_SECS, ssnTimeUp, ssnClockKey());
}
const ssnClockKey = () => "season:" + (SN.mate ? "m" + SN.step : SN.i) + ":" + SN.m.round + ":" + SN.y;
const ssnPlayKey = () => SN.m.round + "-" + SN.i + (SN.shown ? "s" : "q");
function ssnPlayHTML(){
  const ctx = SN.ctx, m = SN.m, Q = SN.q, shown = SN.shown, D = ssnDiv(ctx.div);
  const pip = i => { const done = i < SN.i + (shown ? 1 : 0); return '<i class="' + (done ? (ssnBit(SN.pat, i) ? "hit" : "miss") : i === SN.i ? "cur" : "") + '"></i>'; };
  const opts = Q.o.map((t, i) => '<button class="h2opt' + (shown ? (i === Q.k ? " right" : i === SN.pick ? " wrong" : " dim") : "") + '"' + (shown ? " disabled" : "") + ' onclick="ssnAnswer(' + i + ')"><span class="k">' + "ABCD"[i] + '</span><span class="t">' + esc(String(t)) + '</span></button>').join("");
  return b4Page({ title: "Matchday " + (m.round + 1), ctx: ssnDivName(ctx.div) + " " + ssnYear(SN.y), back: "ssnAskLeave()", leave: "ssnAskLeave()", cls: "snpage sn-play qscreen qfit" + (SN.hold ? " held" : ""),
    score: ssnBoard(ctx, m, SN.gf, SN.ga, SN.pop, (SN.i + 1) + " of " + SSN_Q), body:
    '<span hidden data-snk="' + ssnPlayKey() + '"></span>' +
    '<div class="snbar"><div class="snpips qpips" role="img" aria-label="Question ' + (SN.i + 1) + ' of ' + SSN_Q + '">' + [0, 1, 2].map(pip).join("") + '</div>' +
      (shown ? '<div class="clock snclock stop"><div class="bar"><i style="width:' + Math.round(100 * Math.max(0, SN.left) / SSN_SECS) + '%"></i></div><div class="digits">' + Math.max(0, SN.left).toFixed(1) + '</div></div>'
        : '<div class="clock snclock" id="clock" role="timer"><div class="bar"><i style="width:100%"></i></div><div class="digits">' + SSN_SECS + '.0</div></div>') + '</div>' +
    '<div class="qcard snq' + (shown ? "" : " qin") + '"><div class="snabout">' + (SN.about ? "About " + esc(SN.about) : "Question " + (SN.i + 1) + " of " + SSN_Q) + '</div><div class="qtext">' + esc(String(Q.q)) + '</div><div class="h2mc snopts">' + opts + '</div></div>' +
    '<div class="snsay' + (shown && SN.ok ? " goal" : "") + '" role="status">' + esc(SN.say) + '</div>' + (shown && !SN.ok ? ssnFactHTML(Q) + goOn(b4Btn(SN.i < SSN_Q - 1 ? "Next question" : "Full time", "ssnAdvance()", "gold")) : "") });
}
/* a wrong answer waits for a tap (the fix round: 1.9 seconds was too quick to read), with the answer and what the bank knows about it */
const ssnFactHTML = Q => '<div class="snfact"><b>It was ' + esc(String(Q.o[Q.k])) + '.</b>' + (Q.sub ? '<span>' + esc(String(Q.sub)) + '</span>' : "") + '</div>';
function ssnAnswer(i){
  if(!SN || SN.shown || SN.hold) return;
  audio();
  SN.left = Math.max(0, (T.deadline - performance.now()) / 1000);
  stopTimer();
  ssnReveal(i);
}
function ssnTimeUp(){ if(!SN || SN.shown || SN.hold) return; SN.left = 0; stopTimer(); ssnReveal(-1); }
/* what the third did to the score, in a line */
function ssnSayThird(ok, timeUp, them, opp, ev){
  const you = ev.find(e => e.you);
  if(ok) return (you && you.who ? "Goal! " + you.who + ", " + you.min + "’." : "Goal!") + (them ? " And " + opp + " hit straight back." : "");
  const miss = timeUp ? "Out of time." : "Wide.";
  return miss + (them > 1 ? " " + opp + " score twice." : them ? " " + opp + " score at the other end." : " " + opp + " can’t punish it.");
}
function ssnReveal(i){
  const s = seasonStore(), run = s.run, Q = SN.q, ok = i === Q.k, third = SN.i, ctx = SN.ctx, m = SN.m;
  if(ok) run.live.p |= 1 << third;
  run.live.k = third + 1; run.live.open = 0;
  seasonSave(s);
  const them = ssnTheirs(ctx, m, third, ok);
  SN.shown = true; SN.ok = ok; SN.pick = i; SN.pat = run.live.p;
  if(ok) SN.gf++;
  SN.ga += them;
  /* the rows carry no tier here, so the XP follows the level chosen for the run */
  try{ run.live.xp = (run.live.xp | 0) + (progAnswer({ ok, tier: run.lvl === "hard" || run.lvl === "easy" ? run.lvl : "normal", topic: topicKey(ssnDiv(run.div).quiz) || "general" }) | 0); seasonSave(s); }catch(e){}
  SN.pop = ok ? (them ? "both" : "you") : them ? "them" : null;
  SN.say = ssnSayThird(ok, i < 0, them, m.opp, ssnEvents(ctx, m, run.live.p, third + 1).filter(e => e.third === third));
  try{ if(ok) fb.correct(null); else if(i >= 0) fb.wrong(null); else fb.run = 0; }catch(e){}
  render();
  if(ok) ssnGoalFx();
  try{ a11ySay(ok ? SN.say : SN.say + " It was " + Q.o[Q.k] + "."); }catch(e){}   // after the redraw: b4Score tells a screen reader the score as it draws, and the goal comes after it
  clearTimeout(SSN_TIMER); SSN_TIMER = null;
  if(ok) SSN_TIMER = setTimeout(ssnAdvance, SSN_RIGHT_MS);
}
/* FUN ROUND: A GOAL. The scorer's line stamps in gold (CSS .snsay.goal), your number in the header pops (data-pop) and a
   small burst of the logo's stripes comes off it */
function ssnGoalFx(){
  try{
    const f = typeof fxk === "function" && fxk(); if(!f || !f.ok()) return;
    const me = document.querySelector("#stage .snsb"), side = me && me.getAttribute("data-me") === "1" ? "last" : "first";
    const el = me && me.querySelector(".sb-mid b:" + side + "-child");
    setTimeout(() => { try{ const p = el && el.isConnected && f.at(el); if(p) f.burst(p.x, p.y, { size: "s" }); }catch(e){} }, 160);
  }catch(e){}
}
/* THE MILESTONES ON THE WAY (fun round): going top, and five wins in a row (then ten) */
function ssnMile(ctx, run, before, after, k){
  let wins = 0;
  for(let i = run.res.length - 1; i >= 0; i--){ const y = ssnYours(ctx, ctx.mine[i], +run.res[i]); if(y.gf > y.ga) wins++; else break; }
  if(wins === 5 || wins === 10) return { kind: "run", say: wins + " wins in a row", sub: "Nobody can stop " + run.club + " right now." };
  if(k >= 2 && after === 1 && before !== 1) return { kind: "top", say: "Top of the table", sub: run.club + " go top after matchday " + (ctx.mine[k].round + 1) + "." };
  return null;
}
/* after the full time draws: the table slides into its new order and the points count up; a milestone gets its moment */
function ssnFullFx(){
  try{
    const run = seasonStore().run; if(!run || !SND) return;
    if(typeof fxTableMove === "function") fxTableMove("#stage .sn-full .sntable", "ssn:" + run.id + ":" + run.y);
    const f = typeof fxk === "function" && fxk();
    if(f && SND.mile && !SND.mileShown){ SND.mileShown = true; setTimeout(() => { try{ f.celebrate("record", { at: "#stage .sn-full .snmile" }); }catch(e){} }, 300); }
  }catch(e){}
}
function ssnAdvance(){
  clearTimeout(SSN_TIMER); SSN_TIMER = null;
  if(!SN || !SN.shown || SN.hold) return;
  audio();
  const run = seasonStore().run;
  if(run.live.k >= SSN_Q) return ssnWhistle();
  ssnAsk();
}

/* ---------- the Leave sheet: the clock holds (the fix round) ----------
   The sheet stops the clock and hides the question, so a stopped clock is no time to think; a right answer that was about to move
   on waits too. However the sheet goes (Keep going, a tap beside it, Escape, a pull down), the clock comes back with what it had
   left, on the same question. Leaving costs the question on the screen, which has been seen, and nothing else */
function ssnHold(){
  if(!SN || SN.hold) return;
  SN.hold = { left: SN.shown || SN.cover ? null : Math.max(0, (T.deadline - performance.now()) / 1000), adv: !!SSN_TIMER };
  if(SN.hold.left != null) stopTimer();
  clearTimeout(SSN_TIMER); SSN_TIMER = null;
  ssnHeld(true);
  clearInterval(SSN_WATCH); SSN_WATCH = setInterval(() => { try{ if(!$("#overlay").classList.contains("show")) ssnResume(); }catch(e){ ssnResume(); } }, 150);
}
const ssnHeld = on => { try{ const el = document.querySelector("#stage .sn-play"); if(el) el.classList.toggle("held", on); }catch(e){} };
function ssnResume(){
  clearInterval(SSN_WATCH); SSN_WATCH = null;
  const H = SN && SN.hold;
  if(!H) return;
  SN.hold = null; ssnHeld(false);
  if(SSN_VIEW !== "play" && SSN_VIEW !== "mplay") return;
  if(H.left != null && !SN.shown){ startTimer(H.left, SN.mate ? smTimeUp : ssnTimeUp, ssnClockKey()); T.total = SSN_SECS * 1000; }
  if(H.adv) SSN_TIMER = setTimeout(SN.mate ? smNext : ssnAdvance, SSN_RIGHT_MS / 2);
}
function ssnAskLeave(){
  audio();
  if(!SN) return ssnLeave();
  const live = !SN.shown;
  ssnHold();
  sheet('<h2>Leave the match?</h2><p>' + (live ? "The clock has stopped. If you leave, this question counts as a miss, since you’ve seen it." : "Your answer is in, so leaving costs nothing.") +
    ' The rest of the matchday waits for you.</p>' +
    '<button class="b4btn gold" onclick="closeSheet();ssnResume()">Keep going</button><button class="b4btn quiet" onclick="ssnLeave()">Leave</button>');
}
function ssnLeave(){
  audio();
  const mate = !!(SN && SN.mate);
  clearInterval(SSN_WATCH); SSN_WATCH = null; clearTimeout(SSN_TIMER); SSN_TIMER = null; stopTimer(); closeSheet();
  SN = null; SSN_VIEW = mate ? "mhub" : "hub"; render(); ssnTop();
}

/* ---------- full time ---------- */
function ssnWhistle(){
  clearTimeout(SSN_TIMER); stopTimer();
  try{ progSave(progLoad()); }catch(e){}
  const s = seasonStore(), run = s.run, ctx = ssnCtx(run), k = run.res.length, m = ctx.mine[k], pat = run.live.p;
  const before = k ? ssnRank(ssnTable(ctx, run.res), run.club) : 0;
  const xp = run.live ? run.live.xp | 0 : 0;   // the matchday's answers, kept with the save as they came (live.xp)
  run.res += String(pat); run.live = null;
  const over = ssnOver(run), rec = over ? ssnFile(s) : null;
  seasonSave(s);
  /* the table straight after this round, whatever comes next */
  const after = ssnRank(ssnTable(ctx, run.res, m.round + 1), run.club), y = ssnYours(ctx, m, pat);
  SND = { k, m, pat, y, before, after, over, rec, gap: ssnGap(ctx, k), xp, mile: over ? null : ssnMile(ctx, run, before, after, k) };
  /* Your games (index.html, playLog): a matchday, once (its id is the run's, the season's and the match's) */
  try{ const r = ssnRights(pat), res = y.gf > y.ga ? "W" : y.gf < y.ga ? "L" : "D";
    playLog({ id: "ssn-" + run.id + "-" + run.y + "-" + k, game: "season", xp, score: r, of: SSN_Q, result: res,
      label: (res === "W" ? "Won " : res === "D" ? "Drew " : "Lost ") + y.gf + "–" + y.ga + " v " + m.opp }); }catch(e){}
  SN = null; SSN_VIEW = "full";
  render();
  ssnTop();
  ssnFullFx();
  if(y.gf > y.ga) try{ if(ssnRights(pat) === SSN_Q) ching(); haptic("goal"); }catch(e){}
}
/* the rounds you sit out after this match, in a division with a bye */
const ssnGap = (ctx, k) => { const n = ctx.mine[k + 1]; return n ? n.round - ctx.mine[k].round - 1 : ctx.rounds.length - 1 - ctx.mine[k].round; };
/* "+N XP" for the matchday's answers, the app's one line (index.html, xpLineHTML; the fix round's sweep): with a mate,
   only the first player's, the phone's owner */
const ssnXpLine = (xp, who) => typeof xpLineHTML === "function" ? xpLineHTML(xp, who) : "";
function ssnVerdict(y, r, opp){
  if(r === SSN_Q) return y.gf > y.ga ? "All three right. Nobody beats that." : "All three right, and " + opp + " still got a point. They are that good.";
  if(y.gf > y.ga) return r === 1 ? "One right, one goal, and it held." : "Two right, and that was enough.";
  if(y.gf === y.ga) return r ? "A point. One more right and it was three." : "Nothing right and you still got a point. Take it.";
  return r ? (SSN_Q - r === 1 ? "One wrong answer was all " + opp + " needed." : (SSN_Q - r) + " wrong answers gave " + opp + " the game.") : "Nothing right, and " + opp + " made you pay.";
}
function ssnFullHTML(){
  const D = SND, run = seasonStore().run, ctx = ssnCtx(run), m = D.m, y = D.y, h = m.home ? ctx.club : m.opp, a = m.home ? m.opp : ctx.club;
  const score = b4Score({ home: ssnSide(ctx.land, h), away: ssnSide(ctx.land, a), score: [m.home ? y.gf : y.ga, m.home ? y.ga : y.gf], label: "Full time" });
  const ev = ssnEvents(ctx, m, D.pat), n = run.res.length, next = ctx.mine[n];
  const line = e => '<span class="' + (e.you ? "you" : "") + '"><b>' + e.min + '’</b>' + esc(e.who || (e.you ? ctx.club : m.opp)) + '</span>';
  const others = ctx.rounds[m.round].filter(x => x[0] !== ctx.club && x[1] !== ctx.club);
  const res = x => { const g = ssnAiScore(ctx, m.round, x); return '<div class="snr"><span>' + esc(x[0]) + '</span><b>' + g[0] + '–' + g[1] + '</b><span>' + esc(x[1]) + '</span></div>'; };
  const t = ssnTable(ctx, run.res, m.round + 1), moved = D.before ? D.before - D.after : 0;
  const mv = !D.before || !moved ? "" : '<em class="' + (moved > 0 ? "up" : "dn") + '">' + (moved > 0 ? "Up " : "Down ") + Math.abs(moved) + '</em>';
  const gold = goOn(D.over ? b4Btn("See the final table", "ssnEnd()", "gold") : b4Btn("Play matchday " + (next.round + 1), "ssnPlay()", "gold"));
  return b4Page({ title: "Matchday " + (m.round + 1), ctx: ssnDivName(ctx.div) + " " + ssnYear(run.y), back: "ssnBackFull()", score, cls: "snpage sn-full", body:
    (D.mile ? '<div class="snmile ' + D.mile.kind + '"><b>' + esc(D.mile.say) + '</b><span>' + esc(D.mile.sub) + '</span></div>' : "") +
    '<p class="snverdict">' + esc(ssnVerdict(y, ssnRights(D.pat), m.opp)) + '</p>' + ssnXpLine(D.xp) +
    (ev.length ? '<div class="sngoals">' + ev.map(line).join("") + '</div>' : "") + gold +
    (D.gap > 0 && !D.over ? '<p class="snsmall">You sit out matchday ' + (m.round + 2) + (D.gap > 1 ? " and the next" : "") + '. Your division has an odd number of sides.</p>' : "") +
    '<div class="snwhere"><b>' + ssnOrd(D.after) + '</b>' + mv + '<span>' + ssnPt(ssnPts(t, ctx.club)) + '</span></div>' + ssnTableHTML(ctx, t, run, { around: D.after - 1 }) +
    (others.length ? '<div class="b6hdr snh">The rest of the round</div><div class="snrs">' + others.map(res).join("") + '</div>' : "") +
    (D.over ? "" : b4Btn("The whole table", "ssnBackFull()", "dark")) + b4Btn("Home", "ssnHome()", "quiet") });
}
/* Home, from any result (the fix round): the season waits on its save */
function ssnHome(){ audio(); ssnClose(); }
const ssnPts = (t, n) => (t.find(r => r.n === n) || {}).pts | 0;
function ssnBackFull(){ if(SND && SND.over) return ssnEnd(); audio(); SND = null; SSN_VIEW = "hub"; render(); ssnTop(); }

/* ---------- the end of the season ---------- */
function ssnEnd(){
  audio();
  const s = seasonStore(), run = s.run;
  if(!run || !ssnOver(run)) return;
  const rec = ssnFile(s); seasonSave(s);
  SND = null; SSN_VIEW = "end"; render(); ssnTop();
  ssnMoment(rec);
}
const ssnKind = rec => rec.pos === 1 ? "title" : rec.mv === "up" ? "up" : rec.mv === "down" ? "down" : "";
/* the words of a season's end, for the page and the moment */
function ssnWords(rec){
  const D = ssnDiv(rec.div), K = ssnKind(rec), T = SSN_DATA.lands[rec.land], other = rec.div === T.top ? ssnDiv(T.low).name : ssnDiv(T.top).name;
  if(K === "title" && rec.mv === "up") return [D.name + " champions", "Champions, and up to the " + other + "."];
  if(K === "title") return [D.name + " champions", "Nobody finished above " + rec.club + "."];
  if(K === "up") return ["Promoted", ssnOrd(rec.pos) + " in the " + D.name + ". " + rec.club + " are going up to the " + other + "."];
  if(K === "down") return ["Relegated", ssnOrd(rec.pos) + " in the " + D.name + ". " + rec.club + " are going down to the " + other + "."];
  return ["Season over", ssnOrd(rec.pos) + " in the " + D.name + ". Same division next year."];
}
function ssnEndHTML(){
  const s = seasonStore(), run = s.run, ctx = ssnCtx(run), M = ssnMoves(run), rec = s.done.find(d => d.id === run.id + ":" + run.y), t = ssnTable(ctx, run.res), W = ssnWords(rec), next = ssnYear(run.y + 1);
  const score = b4Score({ home: { name: run.club, club: ssnTeam(ctx.land, run.club).s || null, color: ssnColor(ctx.land, run.club), flag: ssnFlag(ctx.land, run.club) }, score: ssnOrd(rec.pos), label: ssnDivName(run.div) + " " + ssnYear(run.y) });
  const rec5 = [[rec.pts, "pts"], [rec.w, "won"], [rec.d, "drawn"], [rec.l, "lost"], [rec.gf + "–" + rec.ga, "goals"]];
  return b4Page({ title: "Final table", ctx: run.club + " " + ssnYear(run.y), back: "ssnClose()", score, cls: "snpage sn-end", body:
    b4Q(esc(W[0]), esc(W[1])) + '<div class="snrec">' + rec5.map(x => '<span><b>' + x[0] + '</b>' + x[1] + '</span>').join("") + '</div>' +
    b4Btn("Play " + next, "ssnNext()", "gold") + b4Btn("Share", "ssnShare()", "dark") +
    '<div class="snswap"><p><b>Going up</b>' + esc(M.up.join(", ")) + '</p><p><b>Going down</b>' + esc(M.down.join(", ")) + '</p></div>' + ssnKey(run) + ssnTableHTML(ctx, t, run) +
    b4Btn("Your seasons", "ssnBook()", "quiet") + b4Btn("Home", "ssnHome()", "quiet") });
}
/* THE MOMENT: a title, going up, going down. In front of everything, and the final table stays behind it */
function ssnMoment(rec){
  const K = ssnKind(rec);
  /* a season in the middle of the table gets its card too (fun round): quieter, no celebration, the same way back to the table */
  try{
    const W = ssnWords(rec), t = ssnTeam(rec.land, rec.club), o = document.createElement("div");
    o.className = "pgmoment snmoment " + (K === "title" ? "title" : K === "up" ? "promo" : K === "down" ? "down" : "mid");
    o.innerHTML = '<div class="pgm-in"><div class="snstrike">' + (K === "down" ? "" : '<i class="snrays" aria-hidden="true"></i>') + ssnPatch(t.s, 120) + '</div><span class="pgm-k">' + esc(rec.club) + ' ' + ssnYear(rec.y) + '</span><h2>' + esc(W[0]) + '</h2><p>' + esc(W[1]) + ' ' + rec.pts + (rec.pts === 1 ? " point" : " points") + '.</p>' +
      (K === "down" || !K ? "" : '<button class="b6cta" onclick="ssnShare()">Share</button>') + '<button class="' + (K === "down" || !K ? "b6cta" : "b6dark") + '" onclick="ssnMomentClose(this)">See the table</button></div>';
    document.body.appendChild(o);
    ssnFill();
    requestAnimationFrame(() => o.classList.add("on"));
    if(K === "title"){ celebrate(4, { type: "seasonTitle", n: 170 }); slamfx(); haptic("goal"); }
    else if(K === "up"){ celebrate(3, { type: "seasonUp", n: 90 }); ching(); }
  }catch(e){}
}
function ssnMomentClose(btn){ audio(); const o = btn.closest(".pgmoment"); if(o){ o.classList.remove("on"); setTimeout(() => o.remove(), 260); } }
/* THE NEXT SEASON: the same club, in the new division if it moved, and the sides swapped */
function ssnNext(){
  audio();
  const s = seasonStore(), run = s.run;
  if(!run || !ssnOver(run)) return;
  ssnFile(s);
  const N = ssnNextLists(run);
  Object.assign(run, { top: N.top, low: N.low, div: N.div, y: run.y + 1, res: "", live: null });
  seasonSave(s);
  ssnClearMoments();
  SND = null; SSN_VIEW = "hub"; render(); ssnTop();
}
const ssnClearMoments = () => { try{ document.querySelectorAll(".snmoment").forEach(e => e.remove()); }catch(e){} };

/* ---------- your seasons ---------- */
function ssnBook(){ audio(); SSN_VIEW = "book"; render(); ssnTop(); }
function ssnBookHTML(){
  const s = seasonStore(), list = (s.done || []).slice().sort((a, b) => (b.t || 0) - (a.t || 0)), titles = list.filter(d => d.pos === 1).length, ups = list.filter(d => d.mv === "up").length;
  const row = d => '<button class="snbook' + (d.pos === 1 ? " won" : "") + '" onclick="ssnShare(\'' + d.id + '\')" aria-label="Share ' + esc(ssnShareText(d).split("\n")[0]) + '">' + ssnPatchOf(d.land, d.club, 30) +
    '<span class="m"><b>' + esc(d.club) + '</b><small>' + esc(ssnDiv(d.div).name) + ' ' + ssnYear(d.y) + '</small></span><span class="r"><b>' + ssnOrd(d.pos) + '</b><small>' + ssnPt(d.pts) + (d.mv === "up" ? " · up" : d.mv === "down" ? " · down" : "") + '</small></span></button>';
  return b4Page({ title: "Your seasons", ctx: list.length ? list.length + (list.length === 1 ? " season" : " seasons") : "None yet", back: "ssnBack()", cls: "snpage sn-book", body:
    (list.length ? '<div class="snrec three"><span><b>' + list.length + '</b>' + (list.length === 1 ? "season" : "seasons") + '</span><span class="g"><b>' + titles + '</b>' + (titles === 1 ? "title" : "titles") + '</span><span><b>' + ups + '</b>' + (ups === 1 ? "promotion" : "promotions") + '</span></div>' + list.map(row).join("")
      : '<p class="snlead">Finish a season and it goes in here, with every title you win.</p>') });
}

/* ---------- the share ---------- */
function ssnShareText(d){
  return "BALL · Season: " + d.club + " finished " + ssnOrd(d.pos) + " in the " + ssnDiv(d.div).name + " " + ssnYear(d.y) + ", " + ssnPt(d.pts) + (d.pos === 1 ? ". Champions." : d.mv === "up" ? ". Promoted." : d.mv === "down" ? ". Relegated." : "") + "\nballquiz.app";
}
function ssnShare(id){
  audio();
  const s = seasonStore(), d = id ? (s.done || []).find(x => x.id === id) : (s.done || []).slice().sort((a, b) => (b.t || 0) - (a.t || 0))[0];
  if(!d) return;
  try{ tlmEvent("share", { what: "season" }); }catch(e){}
  const text = ssnShareText(d);
  try{ if(navigator.share) return navigator.share({ title: "BALL", text }).catch(() => {}); }catch(e){}
  try{ navigator.clipboard.writeText(text).then(() => toast("Copied. Send it on."), () => toast("Could not copy", true)); }catch(e){ toast("Could not copy", true); }
}

/* ======================================================================================================================
   SEASON WITH A MATE (the fix round, 4 Dec 2026; Martijn: "can't these be played with two people as well?")
   Two players on one phone take a club each in one division: one table, both clubs lit in it, each with its player's name. A
   matchday is each player's own fixture, three questions in turn, behind Derby Duel's cover ("Give the phone to Kim"); the clock
   starts at the tap. WHEN THE TWO CLUBS MEET IT'S A DERBY: each third is one question for both, the home side's player first, and a
   right answer is a goal (both right, a goal each; neither, none). The second player answers without seeing the first one's answer,
   and the third is shown once both are in.
   s.mate, in ball4-season beside the solo run, so it keeps between sessions (and follows the account with the rest of it): {id, seed,
   land, div, lvl, y, top, low, clubs: [2], names: [2], r: rounds played, res: [2 strings: a digit for each of a player's own
   matches, as a solo run's], live, used, tpl, tg, fin}. A derby's goals are each player's right answers. Every other match is the
   solo season's (ssnAiScore), so it is a true table too. One season; Play again starts another with the same two.
   XP: the phone's owner is the first player, and only their answers earn it. Together: who of the two plays for a league is taken
   at kick-off (tgTake("season")), and the final places go at the season's end (tgSend), the better finish first. */
const SM_CTX = new Map();
let SMS = null, SMD = null;   // the set-up on screen {div, clubs, lvl, seat}; the last matchday's full time

/* ---------- the rules ---------- */
function smNewRun(div, clubs, names, lvl, seed, id){
  const D = ssnDiv(div), L = SSN_DATA.lands[D.land], list = k => ssnDiv(k).sides.map(r => r.n);
  return { id: id || Date.now(), seed: seed == null ? Math.floor(Math.random() * 4294967296) : seed, land: D.land, div, lvl, y: SSN_FIRST, top: list(L.top), low: list(L.low),
    clubs: clubs.slice(0, 2), names: names.slice(0, 2), r: 0, res: ["", ""], live: null, used: [], tpl: [], tg: null, fin: null };
}
/* the division's season (ssnCtx with nobody's club), each player's matches, and each club's view of its own: a seed of its own, so
   the two players' thirds are drawn apart */
function smCtx(run){
  const key = [run.id, run.seed, run.y, run.div, run.clubs.join("~")].join("|");
  if(SM_CTX.has(key)) return SM_CTX.get(key);
  const base = ssnCtx({ seed: run.seed, y: run.y, land: run.land, div: run.div, club: null, top: run.top, low: run.low }, run.div), mine = [[], []], at = [{}, {}];
  base.rounds.forEach((rd, i) => rd.forEach(m => run.clubs.forEach((c, p) => {
    if(m[0] !== c && m[1] !== c) return;
    const opp = m[0] === c ? m[1] : m[0];
    at[p][i] = mine[p].length; mine[p].push({ round: i, home: m[0] === c, opp, derby: run.clubs.includes(opp) });
  })));
  const view = run.clubs.map((c, p) => Object.assign({}, base, { club: c, seed: ssnHash(base.seed + ":" + c), mine: mine[p], at: at[p], memo: {} }));
  const C = { base, mine, at, view };
  if(SM_CTX.size > 6) SM_CTX.clear();
  SM_CTX.set(key, C);
  return C;
}
const smOver = run => run.r >= smCtx(run).base.rounds.length;
/* THE TABLE: the two players' matches from their digits, a derby from both, the rest as in a solo season */
function smTable(run, upto){
  const C = smCtx(run);
  return ssnTally(C.base, upto == null ? run.r : upto, (r, m) => {
    const a = run.clubs.indexOf(m[0]), b = run.clubs.indexOf(m[1]);
    if(a < 0 && b < 0) return ssnAiScore(C.base, r, m);
    if(a >= 0 && b >= 0){ const x = C.at[a][r], y = C.at[b][r]; return x < run.res[a].length && y < run.res[b].length ? [ssnRights(+run.res[a][x]), ssnRights(+run.res[b][y])] : null; }
    const p = a >= 0 ? a : b, k = C.at[p][r];
    if(k >= run.res[p].length) return null;
    const y = ssnYours(C.view[p], C.mine[p][k], +run.res[p][k]);
    return C.mine[p][k].home ? [y.gf, y.ga] : [y.ga, y.gf];
  });
}
/* A MATCHDAY: each player's match (null for a bye) and the order of the questions. Apart, the first player's three then the
   second's; a derby goes third by third, the home side's player first */
function smRound(run, r){
  r = r == null ? run.r : r;
  const C = smCtx(run), ms = [0, 1].map(p => C.at[p][r] == null ? null : C.mine[p][C.at[p][r]]), derby = !!(ms[0] && ms[0].derby), seq = [];
  const home = derby ? (ms[0].home ? 0 : 1) : null;
  if(derby) for(let i = 0; i < SSN_Q; i++) seq.push({ p: home, i }, { p: 1 - home, i });
  else [0, 1].forEach(p => { if(ms[p]) for(let i = 0; i < SSN_Q; i++) seq.push({ p, i }); });
  return { r, ms, derby, seq, home };
}
/* a derby as it stands: each side's right answers in the thirds both have answered */
function smDerbyScore(R, pats, thirds){
  const n = (pat, k) => { let x = 0; for(let i = 0; i < k; i++) x += ssnBit(pat, i); return x; };
  return { home: n(pats[R.home], thirds), away: n(pats[1 - R.home], thirds) };
}
/* a player's match as it stands, from their side */
function smSoFar(run, R, L, p){
  const C = smCtx(run), m = R.ms[p];
  if(!m) return null;
  if(R.derby){ const d = smDerbyScore(R, L.p, Math.floor(L.step / 2)); return p === R.home ? { gf: d.home, ga: d.away } : { gf: d.away, ga: d.home }; }
  return ssnYoursSoFar(C.view[p], m, { k: R.seq.slice(0, L.step).filter(x => x.p === p).length, p: L.p[p] });
}
const smSide = (run, n) => { const t = ssnTeam(run.land, n); return t.of ? null : t.s; };
const smWho = run => { const w = {}; run.clubs.forEach((c, p) => { w[c] = run.names[p]; }); return w; };
/* the phone's owner is the first player; the names are the party's, as Derby Duel's */
const smNames = () => { const n = partyNames(); return [n[0], n[1] || "Player 2"]; };

/* ---------- the set-up ---------- */
function smInit(){
  const s = seasonStore(), was = s.mate, fav = ssnFav();
  SMS = was ? { div: was.div, clubs: was.clubs.slice(), lvl: was.lvl, seat: 0 } : { div: fav ? fav.div : null, clubs: [fav ? fav.n : null, null], lvl: "normal", seat: 0 };
  if(SMS.div && !ssnDiv(SMS.div)) SMS = { div: null, clubs: [null, null], lvl: "normal", seat: 0 };
}
function smSetHTML(){
  const M = SMS, names = smNames(), raw = partyRaw().names || [], both = M.div && M.clubs[0] && M.clubs[1];
  const lg = k => { const D = ssnDiv(k); return '<button class="snlg' + (M.div === k ? " on" : "") + '" aria-pressed="' + (M.div === k) + '" onclick="smDiv(\'' + k + '\')">' + compBadge(D.quiz, 40) + '<span><b>' + esc(D.name) + '</b><small>' + esc(SSN_DATA.lands[D.land].name) + '</small></span></button>'; };
  const club = i => { const n = M.clubs[i], t = n ? ssnTeam(ssnDiv(M.div).land, n) : null;
    return '<button class="smclub' + (n ? "" : " none") + '" onclick="smPickFor(' + i + ')"' + (M.div ? "" : " disabled") + ' aria-label="' + esc(names[i] + ": " + (n ? n + ", change" : "pick a club")) + '">' +
      (t ? ssnPatch(t.s, 44) : '<span class="smq" aria-hidden="true">?</span>') + '<span><small>' + esc(names[i]) + '</small><b>' + esc(n || "Pick a club") + '</b></span></button>'; };
  const lvl = l => '<button aria-pressed="' + (M.lvl === l[0]) + '" onclick="smLvl(\'' + l[0] + '\')">' + l[1] + '</button>';
  return b4Page({ title: "Season", ctx: "With a mate · one phone", back: "ssnClose()", cls: "snpage sn-mset", rules: ["season", "pick"], body: ssnModeHTML(true) +
    '<p class="snlead">Two of you, a club each in the same division, one table. Your own three questions every matchday, and when your clubs meet it’s a derby.</p>' +
    '<div class="b6hdr snh">Who’s playing</div><div class="partynames snmnames">' + [0, 1].map(i => '<input class="partyname" maxlength="16" autocomplete="off" placeholder="Player ' + (i + 1) + '" aria-label="Player ' + (i + 1) +
      '" value="' + esc(String(raw[i] || "")) + '" oninput="smName(' + i + ',this.value)">').join("") + '</div>' +
    '<div class="b6hdr snh">The division</div><div class="snlgs">' + Object.keys(SSN_DATA.divisions).map(lg).join("") + '</div>' +
    '<div class="b6hdr snh">Your clubs</div><div class="smclubs">' + club(0) + club(1) + '</div>' +
    '<div class="b6hdr snh">The questions</div><div class="b6seg b6ans snmode" role="group" aria-label="How hard">' + SSN_LEVELS.map(lvl).join("") + '</div>' +
    '<p class="snsmall">' + esc((SSN_LEVELS.find(l => l[0] === M.lvl) || SSN_LEVELS[1])[3]) + '. The first player is the phone’s owner, and only their answers earn XP.</p>' +
    (both ? b4Btn("Kick off", "smKick()", "gold") : '<button class="b4btn gold" disabled>' + (M.div ? "Pick a club each" : "Pick a division") + '</button>') });
}
/* a name changes nothing on the page but the club buttons' labels: no redraw, which would throw the tap on Kick off away */
function smName(i, v){
  setPartyName(i, v);
  try{ const b = document.querySelectorAll(".smclub small")[i]; if(b) b.textContent = smNames()[i]; }catch(e){}
}
function smDiv(k){
  audio();
  try{ haptic("select"); }catch(e){}
  try{ document.activeElement.blur(); }catch(e){}
  if(!SMS || !ssnDiv(k)) return;
  if(SMS.div !== k){ SMS.div = k; SMS.clubs = [null, null]; }
  render();
}
function smLvl(l){ audio(); if(!SMS || !SSN_LEVELS.some(x => x[0] === l)) return; SMS.lvl = l; try{ haptic("select"); }catch(e){} render(); }
function smPickFor(i){ audio(); if(!SMS || !SMS.div) return; try{ document.activeElement.blur(); }catch(e){} SMS.seat = i; SSN_VIEW = "mclub"; render(); ssnTop(); }
function smClubHTML(){
  const M = SMS, D = ssnDiv(M.div), other = M.clubs[1 - M.seat], name = smNames()[M.seat];
  const was = r => r.in === M.div ? ssnOrd(r.pos) + " in " + SSN_DATA.table : r.tier === 1 ? "Came down" : "Came up";
  const tile = (r, i) => '<button class="sntile' + (M.clubs[M.seat] === r.n ? " fav" : "") + '" onclick="smSetClub(' + i + ')">' + ssnPatch(r.s, 34) + '<span><b>' + esc(r.n) + '</b><small>' + esc(was(r)) + '</small></span></button>';
  return b4Page({ title: name + "’s club", ctx: ssnDivName(M.div) + " · pick a club", back: "ssnBack()", cls: "snpage sn-club", body:
    '<div class="sngrid">' + smClubList().map(tile).join("") + '</div>' + (D.sides.some(r => r.of) ? '<p class="snsmall">Reserve sides play but can’t go up, so they aren’t on the list.</p>' : "") });
}
/* the picker's clubs: the solo picker's order, without the other player's club */
const smClubList = () => ssnPickable(SMS.div).filter(r => r.n !== SMS.clubs[1 - SMS.seat]);
function smSetClub(i){
  audio();
  const r = SMS && SMS.div ? smClubList()[i] : null;
  if(!r) return;
  try{ haptic("select"); }catch(e){}
  SMS.clubs[SMS.seat] = r.n;
  SSN_VIEW = "mset"; render(); ssnTop();
}
function smKick(){
  audio();
  const M = SMS, names = smNames();
  if(!M || !M.div || !M.clubs[0] || !M.clubs[1]) return toast("Pick a club each first", true);
  if(M.clubs[0] === M.clubs[1]) return toast("One club each. That’s the whole point.", true);
  if(names[0].trim().toLowerCase() === names[1].trim().toLowerCase()) return toast("Two different names, or nobody will know who won", true);
  smStart(names, M.clubs, M.div, M.lvl);
}
/* a mate season starts: on the save at once. Together takes who of the two plays for a league now */
function smStart(names, clubs, div, lvl){
  const s = seasonStore();
  s.mate = smNewRun(div, clubs, names, lvl); s.mode = "mate";
  try{ if(typeof tgTake === "function") s.mate.tg = tgTake("season", s.mate.names); }catch(e){}
  seasonSave(s);
  ssnAskDecks(s.mate);
  SMD = null; SN = null; SSN_VIEW = "mhub"; render(); ssnTop();
}
function smAskOver(){
  audio();
  sheet('<h2>Start over?</h2><p>This season with a mate stops here and can’t be picked up again.</p>' +
    '<button class="b4btn gold" onclick="closeSheet()">Keep this season</button><button class="b4btn quiet" onclick="smOverGo()">Start over</button>');
}
function smOverGo(){ audio(); closeSheet(); smInit(); SSN_VIEW = "mset"; render(); ssnTop(); }

/* ---------- the hub ---------- */
function smFixHTML(run, R, p, L){
  const m = R.ms[p], c = run.clubs[p], cp = clubPair(ssnTeam(run.land, c).s, ssnTeam(run.land, m.opp).s), now = L ? smSoFar(run, R, L, p) : null;
  const h = m.home ? c : m.opp, a = m.home ? m.opp : c, ph = m.home ? 0 : 1;
  return '<div class="snnext smnext" style="--hg:' + cp[ph].glow + ';--ag:' + cp[1 - ph].glow + '"><div class="snnk"><span>' + (R.derby ? "Derby day" : esc(run.names[p])) + '</span><span>' + (R.derby ? "Both of you" : m.home ? "Home" : "Away") + '</span></div>' +
    '<div class="snnm"><span' + (h === c || R.derby ? ' class="me"' : "") + '>' + ssnPatchOf(run.land, h, 44) + '<b>' + esc(ssnReserve(h)) + '</b></span><em' + (now ? ' class="sc"' : "") + '>' +
      (now ? (m.home ? now.gf + "–" + now.ga : now.ga + "–" + now.gf) : "v") + '</em><span' + (a === c || R.derby ? ' class="me"' : "") + '>' + ssnPatchOf(run.land, a, 44) + '<b>' + esc(ssnReserve(a)) + '</b></span></div></div>';
}
function smHubHTML(){
  const s = seasonStore(), run = s.mate, C = smCtx(run), R = smRound(run), L = run.live && run.live.r === run.r ? run.live : null, md = run.r + 1, t = smTable(run), ready = ssnDecksIn(run);
  const where = run.r ? run.names.map((n, p) => n + " " + ssnOrd(ssnRank(t, run.clubs[p]))).join(" · ") : "";
  const bye = [0, 1].filter(p => !R.ms[p]).map(p => '<p class="snsmall">' + esc(run.clubs[p]) + ' sit this one out: the division has an odd number of sides.</p>').join("");
  const fx = R.derby ? smFixHTML(run, R, R.home, L) : [0, 1].filter(p => R.ms[p]).map(p => smFixHTML(run, R, p, L)).join("");
  return b4Page({ title: "Season with a mate", ctx: ssnDivName(run.div) + " " + ssnYear(run.y), back: "ssnClose()", cls: "snpage sn-hub sn-mhub", rules: ["season", "hub"], body:
    ssnModeHTML(true) + fx + bye +
    (ready ? b4Btn((L ? "Carry on matchday " : "Play matchday ") + md, "smPlay()", "gold") : '<button class="b4btn gold" disabled>Loading the questions…</button>') +
    (where ? '<p class="snsmall smwhere">' + esc(where) + '</p>' : "") +
    '<div class="b6hdr snh">' + (run.r ? "The table" : "Everybody starts on nothing") + '</div>' + ssnTableHTML(C.base, t, run, { who: smWho(run) }) + ssnKey(run) +
    b4Btn("Start over", "smAskOver()", "quiet") });
}

/* ---------- a matchday ---------- */
function smPlay(){
  audio();
  const s = seasonStore(), run = s.mate;
  if(!run || !SSN_DATA) return;
  if(smOver(run)){ SSN_VIEW = "mend"; render(); return; }
  if(!ssnDecksIn(run)){ ssnAskDecks(run); return toast("Those questions are still loading, give it a second", true); }
  const R = smRound(run);
  if(!run.live || run.live.r !== run.r) run.live = { r: run.r, step: 0, p: [0, 0], open: 0, asked: [], dq: null, xp: 0 };
  /* left on a question: a miss for whoever had it. In a derby the second player still gets the same question */
  if(run.live.open){ run.live.open = 0; run.live.step++; if(R.derby && run.live.step % 2 === 0) run.live.dq = null; }
  seasonSave(s);
  try{ wakeLock(); }catch(e){}
  SN = { mate: true, R, y: run.y, cover: true, q: null, shown: false, ok: false, locked: false, pick: null, say: "", pop: null, left: SSN_SECS, hold: null };
  SSN_VIEW = "mplay";
  if(run.live.step >= R.seq.length) return smWhistle();
  smSet(); render(); ssnTop();
}
/* whose turn it is and on what */
function smSet(){
  const run = seasonStore().mate, L = run.live, R = SN.R, st = R.seq[L.step], C = smCtx(run);
  Object.assign(SN, { step: L.step, p: st.p, i: st.i, m: R.ms[st.p], ctx: C.view[st.p] });
}
function smUncover(){
  if(!SN || !SN.mate || !SN.cover || SN.hold) return;
  audio();
  SN.cover = false;
  smAsk();
}
function smAsk(){
  const s = seasonStore(), run = s.mate, L = run.live, R = SN.R;
  smSet();
  let Q = R.derby && L.step % 2 === 1 ? L.dq : null;   // a derby's second player: the same question
  if(!Q){
    const want = R.derby ? [smSide(run, run.clubs[R.home]), smSide(run, run.clubs[1 - R.home]), null][SN.i] : ssnWant(SN.ctx, SN.m, SN.i);
    Q = ssnPick(run, want, L.asked);
    if(!Q) return toast("We’re short of questions here. Try another level.", true);
    if(R.derby) L.dq = Q;
  }
  L.open = 1;
  seasonSave(s);
  const about = Q.about ? [SN.ctx.club, SN.m.opp].find(n => smSide(run, n) === Q.about) || null : null;
  Object.assign(SN, { cover: false, q: Q, shown: false, ok: false, locked: false, pick: null, say: "", pop: null, left: SSN_SECS, hold: null, about });
  render(); ssnTop();
  startTimer(SSN_SECS, smTimeUp, ssnClockKey());
}
function smAnswer(i){
  if(!SN || !SN.mate || SN.cover || SN.shown || SN.hold) return;
  audio();
  SN.left = Math.max(0, (T.deadline - performance.now()) / 1000);
  stopTimer();
  smReveal(i);
}
function smTimeUp(){ if(!SN || !SN.mate || SN.cover || SN.shown || SN.hold) return; SN.left = 0; stopTimer(); smReveal(-1); }
function smDerbySay(run, R, hr, ar){
  const h = R.home, a = 1 - h, cl = p => ssnReserve(run.clubs[p]);
  if(hr && ar) return "Both right: a goal each.";
  if(!hr && !ar) return "Neither of you got it. No goal.";
  const w = hr ? h : a;
  return run.names[w] + " got it and " + run.names[1 - w] + " didn’t: a goal to " + cl(w) + ".";
}
function smReveal(i){
  const s = seasonStore(), run = s.mate, L = run.live, Q = SN.q, ok = i === Q.k, p = SN.p, R = SN.R;
  if(ok) L.p[p] |= 1 << SN.i;
  L.step++; L.open = 0;
  /* the phone's owner is the first player: only their answers earn XP */
  if(p === 0) try{ L.xp = (L.xp | 0) + (progAnswer({ ok, tier: run.lvl === "hard" || run.lvl === "easy" ? run.lvl : "normal", topic: topicKey(ssnDiv(run.div).quiz) || "general" }) | 0); }catch(e){}
  SN.shown = true; SN.ok = ok; SN.pick = i;
  try{ if(ok) fb.correct(null); else if(i >= 0) fb.wrong(null); else fb.run = 0; }catch(e){}
  clearTimeout(SSN_TIMER); SSN_TIMER = null;
  if(R.derby && L.step % 2 === 1){
    /* the first of the two: locked in, and nothing shown, since the other player gets the same question */
    seasonSave(s);
    SN.locked = true; SN.say = i < 0 ? "Out of time. Locked in as a miss." : "Locked in.";
    render();
    try{ a11ySay(SN.say + " Pass the phone to " + run.names[1 - p] + "."); }catch(e){}
    return;
  }
  if(R.derby){
    L.dq = null;
    const hr = ssnBit(L.p[R.home], SN.i), ar = ssnBit(L.p[1 - R.home], SN.i);
    SN.pop = hr && ar ? "both" : hr ? "you" : ar ? "them" : null;
    SN.say = smDerbySay(run, R, hr, ar);
  } else {
    const them = ssnTheirs(SN.ctx, SN.m, SN.i, ok);
    SN.pop = ok ? (them ? "both" : "you") : them ? "them" : null;
    SN.say = ssnSayThird(ok, i < 0, them, ssnReserve(SN.m.opp), ssnEvents(SN.ctx, SN.m, L.p[p], SN.i + 1).filter(e => e.third === SN.i));
  }
  seasonSave(s);
  render();
  if(ok) ssnGoalFx();
  try{ a11ySay(ok ? SN.say : SN.say + " It was " + Q.o[Q.k] + "."); }catch(e){}
  if(ok && !R.derby) SSN_TIMER = setTimeout(smNext, SSN_RIGHT_MS);
}
/* after an answer: the next question, the phone across, or full time */
function smNext(){
  clearTimeout(SSN_TIMER); SSN_TIMER = null;
  if(!SN || !SN.mate || !SN.shown || SN.hold) return;
  audio();
  const run = seasonStore().mate, L = run.live, R = SN.R;
  if(L.step >= R.seq.length) return smWhistle();
  if(R.seq[L.step].p !== R.seq[L.step - 1].p){
    Object.assign(SN, { cover: true, q: null, shown: false, ok: false, locked: false, pick: null, say: "", pop: null });
    smSet(); render(); ssnTop();
    return;
  }
  smAsk();
}
function smNextLabel(run, R, L){
  if(L.step >= R.seq.length) return "Full time";
  const nx = R.seq[L.step];
  if(nx.p !== R.seq[L.step - 1].p) return "Pass to " + esc(run.names[nx.p]);
  return R.derby ? "Next third" : "Next question";
}
function smAskLeave(){
  audio();
  if(!SN || !SN.mate) return ssnLeave();
  const run = seasonStore().mate, live = !SN.cover && !SN.shown, who = run.names[SN.p];
  ssnHold();
  sheet('<h2>Leave the matchday?</h2><p>' + (live ? "The clock has stopped. If you leave, this question counts as a miss for " + esc(who) + ", since they’ve seen it." : "Nothing is lost: every answer so far is saved.") +
    ' The rest of the matchday waits for you both.</p>' +
    '<button class="b4btn gold" onclick="closeSheet();ssnResume()">Keep going</button><button class="b4btn quiet" onclick="ssnLeave()">Leave</button>');
}

/* ---------- the matchday's screens ---------- */
/* the header: the player's own match, or the derby from the home side, as it stands */
function smBoard(run, R, L, p, pop, label){
  const C = smCtx(run), q = R.derby ? R.home : p, now = smSoFar(run, R, L, q) || { gf: 0, ga: 0 };
  return ssnBoard(C.view[q], R.ms[q], now.gf, now.ga, pop, label);
}
function smCoverLine(run, R, L){
  const st = R.seq[L.step], to = run.names[st.p], from = run.names[1 - st.p], m = R.ms[st.p];
  if(R.derby){
    if(L.step === 0) return "Derby day. Each third is one question for you both, " + to + " first, and a right answer is a goal. Tap when you’re ready.";
    if(st.i === R.seq[L.step - 1].i) return "Same question " + from + " just had. " + from + ", no hints. Tap when you’re ready.";
    return "Third " + (st.i + 1) + " of 3. One question for you both, " + to + " first. Tap when you’re ready.";
  }
  const h = m.home ? run.clubs[st.p] : m.opp, a = m.home ? m.opp : run.clubs[st.p];
  return "Your three questions: " + ssnReserve(h) + " v " + ssnReserve(a) + ". " + from + ", look away. Tap when you’re ready.";
}
function smCoverHTML(){
  const run = seasonStore().mate, R = SN.R, L = run.live, p = SN.p, c = run.clubs[p];
  return b4Page({ title: "Matchday " + (R.r + 1), ctx: ssnDivName(run.div) + " " + ssnYear(run.y) + (R.derby ? " · the derby" : ""), back: "smAskLeave()", leave: "smAskLeave()", cls: "snpage sn-play sn-mcover qfit",
    score: smBoard(run, R, L, p, null, R.derby ? "Derby" : (SN.m.home ? "Home" : "Away")), body:
    '<div class="smcover">' + b4Q("Give the phone to " + esc(run.names[p]), esc(smCoverLine(run, R, L))) +
    '<div class="smart" style="--cg:' + clubColours(ssnTeam(run.land, c).s).glow + '">' + ssnPatchOf(run.land, c, 96) + '<b>' + esc(c) + '</b></div>' +
    b4Btn("I’m " + esc(run.names[p]) + " · show my question", "smUncover()", "gold") + '</div>' });
}
function smQHTML(){
  const run = seasonStore().mate, R = SN.R, L = run.live, Q = SN.q, shown = SN.shown, locked = SN.locked, p = SN.p;
  /* the player's own thirds: done, the one they're on, to come */
  const pip = i => { const done = i < SN.i || (i === SN.i && shown); return '<i class="' + (done && !(locked && i === SN.i) ? (ssnBit(L.p[p], i) ? "hit" : "miss") : i === SN.i ? "cur" : "") + '"></i>'; };
  const cls = i => !shown ? "" : locked ? (i === SN.pick ? "" : " dim") : i === Q.k ? " right" : i === SN.pick ? " wrong" : " dim";
  const opts = Q.o.map((t, i) => '<button class="h2opt' + cls(i) + '"' + (shown ? " disabled" : "") + ' onclick="smAnswer(' + i + ')"><span class="k">' + "ABCD"[i] + '</span><span class="t">' + esc(String(t)) + '</span></button>').join("");
  const tag = SN.about ? "About " + esc(SN.about) : R.derby ? "Third " + (SN.i + 1) + " of 3 · the same for you both" : "Question " + (SN.i + 1) + " of " + SSN_Q;
  const wait = shown && (locked || !SN.ok || R.derby);
  return b4Page({ title: run.names[p], ctx: "Matchday " + (R.r + 1) + (R.derby ? " · the derby" : " · " + ssnReserve(R.ms[p].home ? run.clubs[p] : R.ms[p].opp) + " v " + ssnReserve(R.ms[p].home ? R.ms[p].opp : run.clubs[p])),
    back: "smAskLeave()", leave: "smAskLeave()", cls: "snpage sn-play qscreen qfit sn-mq" + (SN.hold ? " held" : ""), score: smBoard(run, R, L, p, shown && !locked ? SN.pop : null, R.derby ? "Third " + (SN.i + 1) : (SN.i + 1) + " of " + SSN_Q), body:
    '<span hidden data-snk="m' + R.r + "-" + SN.step + (shown ? "s" : "q") + '"></span>' +
    '<div class="snbar"><div class="snpips qpips" role="img" aria-label="Question ' + (SN.i + 1) + ' of ' + SSN_Q + '">' + [0, 1, 2].map(pip).join("") + '</div>' +
      (shown ? '<div class="clock snclock stop"><div class="bar"><i style="width:' + Math.round(100 * Math.max(0, SN.left) / SSN_SECS) + '%"></i></div><div class="digits">' + Math.max(0, SN.left).toFixed(1) + '</div></div>'
        : '<div class="clock snclock" id="clock" role="timer"><div class="bar"><i style="width:100%"></i></div><div class="digits">' + SSN_SECS + '.0</div></div>') + '</div>' +
    '<div class="qcard snq' + (shown ? "" : " qin") + '"><div class="snabout">' + tag + '</div><div class="qtext">' + esc(String(Q.q)) + '</div><div class="h2mc snopts">' + opts + '</div></div>' +
    '<div class="snsay' + (shown && SN.ok ? " goal" : "") + '" role="status">' + esc(SN.say) + '</div>' +
    (shown && !SN.ok && !locked ? ssnFactHTML(Q) : "") + (wait ? goOn(b4Btn(smNextLabel(run, R, L), "smNext()", "gold")) : "") });
}

/* ---------- full time ---------- */
function smWhistle(){
  clearTimeout(SSN_TIMER); SSN_TIMER = null; stopTimer();
  try{ progSave(progLoad()); }catch(e){}
  const s = seasonStore(), run = s.mate, L = run.live, R = smRound(run), C = smCtx(run), pats = L.p.slice(), xp = L.xp | 0;
  const before = run.r ? run.clubs.map(c => ssnRank(smTable(run), c)) : [0, 0];
  [0, 1].forEach(p => { if(R.ms[p]) run.res[p] += String(pats[p]); });
  run.r++; run.live = null;
  const t = smTable(run), after = run.clubs.map(c => ssnRank(t, c)), over = smOver(run);
  if(over) smFinish(run, t);
  seasonSave(s);
  const ys = [0, 1].map(p => !R.ms[p] ? null : R.derby ? { gf: ssnRights(pats[p]), ga: ssnRights(pats[1 - p]) } : ssnYours(C.view[p], R.ms[p], pats[p]));
  try{ playLog({ id: "ssm-" + run.id + "-" + R.r, game: "season", xp, label: "Matchday " + (R.r + 1) + " with " + run.names[1] }); }catch(e){}
  SMD = { R, pats, ys, before, after, over, xp };
  SN = null; SSN_VIEW = "mfull";
  render(); ssnTop();
  try{ if(ys.some(y => y && y.gf > y.ga)) haptic("goal"); }catch(e){}
}
/* THE SEASON'S END, once: the places, and the result for a league (Together), the better finish first */
function smFinish(run, t){
  if(run.fin) return;
  run.fin = run.clubs.map(c => ssnRank(t, c));
  try{ if(typeof tgSend === "function") tgSend(run, "season", run.clubs.map(c => (t.find(x => x.n === c) || {}).pts | 0), run.fin.map(x => -x)); }catch(e){}
}
function smResHTML(run, R, D, p){
  const m = R.ms[p], y = D.ys[p], c = run.clubs[p], h = m.home ? c : m.opp, a = m.home ? m.opp : c;
  return '<div class="smres"><span class="smwho">' + esc(run.names[p]) + '</span><div class="snr"><span>' + esc(ssnReserve(h)) + '</span><b>' + (m.home ? y.gf + "–" + y.ga : y.ga + "–" + y.gf) + '</b><span>' + esc(ssnReserve(a)) + '</span></div>' +
    '<p>' + esc(ssnVerdict(y, ssnRights(D.pats[p]), ssnReserve(m.opp))) + '</p></div>';
}
function smFullHTML(){
  const D = SMD, run = seasonStore().mate, C = smCtx(run), R = D.R, t = smTable(run, R.r + 1);
  let score = "", lead = "";
  if(R.derby){
    const h = R.home, y = D.ys[h], m = R.ms[h];
    score = b4Score({ home: ssnSide(run.land, run.clubs[h]), away: ssnSide(run.land, m.opp), score: [y.gf, y.ga], label: "Derby · full time" });
    lead = '<p class="snverdict">' + esc(y.gf === y.ga ? "The derby ends level, " + y.gf + "–" + y.ga + ". Nobody gets to gloat." : run.names[y.gf > y.ga ? h : 1 - h] + " wins the derby.") + '</p>';
  } else lead = [0, 1].filter(p => R.ms[p]).map(p => smResHTML(run, R, D, p)).join("");
  const where = run.clubs.map((c, p) => { const mv = D.before[p] ? D.before[p] - D.after[p] : 0; return '<span><b>' + ssnOrd(D.after[p]) + '</b>' + esc(run.names[p]) + (mv ? '<em class="' + (mv > 0 ? "up" : "dn") + '">' + (mv > 0 ? "Up " : "Down ") + Math.abs(mv) + '</em>' : "") + '</span>'; }).join("");
  const next = R.r + 2;
  return b4Page({ title: "Matchday " + (R.r + 1), ctx: ssnDivName(run.div) + " " + ssnYear(run.y) + " · with a mate", back: "smBackFull()", score, cls: "snpage sn-full sn-mfull", body:
    lead + ssnXpLine(D.xp, run.names[0]) + goOn(D.over ? b4Btn("See who finished higher", "smEnd()", "gold") : b4Btn("Play matchday " + next, "smPlay()", "gold")) +
    '<div class="smwhere2">' + where + '</div>' + ssnTableHTML(C.base, t, run, { who: smWho(run) }) + b4Btn("Home", "ssnHome()", "quiet") });
}
function smBackFull(){ audio(); if(SMD && SMD.over) return smEnd(); SMD = null; SSN_VIEW = "mhub"; render(); ssnTop(); }
function smEnd(){ audio(); SMD = null; SSN_VIEW = "mend"; render(); ssnTop(); try{ celebrate(3, { type: "seasonUp", n: 70 }); ching(); }catch(e){} }
/* THE SHARED FULL TIME (the fix round's pattern, Letter Box's): both players, the better finish first, a winner line; Play again
   with the same two and Home; the final table under it */
function smEndHTML(){
  const s = seasonStore(), run = s.mate, C = smCtx(run), t = smTable(run), fin = run.fin || run.clubs.map(c => ssnRank(t, c)), w = fin[0] < fin[1] ? 0 : 1;
  const row = p => { const r = t.find(x => x.n === run.clubs[p]) || {}; return { pos: p === w ? 1 : 2, crest: ssnPatchOf(run.land, run.clubs[p], 36), name: esc(run.names[p]), sub: esc(run.clubs[p]),
    vals: { fin: ssnOrd(fin[p]), pts: r.pts | 0 } }; };
  const tbl = stdHTML({ label: "Season with a mate", key: "ssn:mate", cls: "smtable", head: "Player", fit: true, rows: [w, 1 - w].map(row),
    cols: [{ k: "fin", h: "Finished", w: 76, a: "finished" }, { k: "pts", h: "Pts", b: true, w: 50, a: "points" }] });
  return b4Page({ title: "Season with a mate", ctx: ssnDivName(run.div) + " " + ssnYear(run.y), back: "ssnClose()", cls: "snpage sn-end sn-mend", body:
    b4Q(esc(run.names[w]) + " wins the season", esc(run.clubs[w] + " finished " + ssnOrd(fin[w]) + ", " + run.clubs[1 - w] + " " + ssnOrd(fin[1 - w]) + ".")) + tbl +
    b4Btn("Play again", "smAgain()", "gold") + b4Btn("Share", "smShare()", "dark") + b4Btn("Home", "ssnHome()", "quiet") +
    '<div class="b6hdr snh">The final table</div>' + ssnKey(run) + ssnTableHTML(C.base, t, run, { who: smWho(run) }) });
}
/* the same two, the same clubs and division, a new season */
function smAgain(){ audio(); const run = seasonStore().mate; if(!run) return; smStart(run.names, run.clubs, run.div, run.lvl); }
function smShareText(run){
  const t = smTable(run), fin = run.fin || run.clubs.map(c => ssnRank(t, c));
  return "BALL · Season with a mate: " + run.names.map((n, p) => n + " (" + run.clubs[p] + ") " + ssnOrd(fin[p])).join(", ") + " in the " + ssnDiv(run.div).name + " " + ssnYear(run.y) + "\nballquiz.app";
}
function smShare(){
  audio();
  const run = seasonStore().mate;
  if(!run) return;
  try{ tlmEvent("share", { what: "season" }); }catch(e){}
  const text = smShareText(run);
  try{ if(navigator.share) return navigator.share({ title: "BALL", text }).catch(() => {}); }catch(e){}
  try{ navigator.clipboard.writeText(text).then(() => toast("Copied. Send it on."), () => toast("Could not copy", true)); }catch(e){ toast("Could not copy", true); }
}
/* Together: the two places for a league, as Derby Duel's (the party's names) */
try{ if(typeof TG_SEATS === "object" && TG_SEATS && !TG_SEATS.season) TG_SEATS.season = { len: 16, max: () => 2, get: () => ({ n: 2, names: tgPad(partyRaw().names, 2) }),
  put: (n, names) => { tgPad(names, 2).forEach((v, i) => setPartyName(i, v)); }, draw: () => render() }; }catch(e){}

/* ---------- getting about ---------- */
function ssnTop(){ try{ window.scrollTo(0, 0); }catch(e){} }
function ssnPickDiv(k){ audio(); try{ haptic("select"); }catch(e){} SSN_PICK = { div: k, club: null }; SSN_VIEW = "club"; render(); ssnTop(); }
function ssnPickClub(i){ audio(); try{ haptic("select"); }catch(e){} SSN_PICK.club = ssnPickable(SSN_PICK.div)[i].n; SSN_VIEW = "level"; render(); ssnTop(); }
function ssnPickFav(){ const f = ssnFav(); if(!f) return; audio(); SSN_PICK = { div: f.div, club: f.n }; SSN_VIEW = "level"; render(); ssnTop(); }
/* a season starts: on the save at once, and the only way a run is replaced */
function ssnStart(lvl){
  audio();
  if(!SSN_PICK.div || !SSN_PICK.club) return;
  const s = seasonStore();
  s.run = ssnNewRun(SSN_PICK.div, SSN_PICK.club, lvl);
  seasonSave(s);
  ssnAskDecks(s.run);
  SSN_PICK = { div: null, club: null }; SND = null; SSN_VIEW = "hub";
  render(); ssnTop();
}
function ssnClose(){
  clearTimeout(SSN_TIMER); SSN_TIMER = null; clearInterval(SSN_WATCH); SSN_WATCH = null; stopTimer(); ssnClearMoments();
  SSN_VIEW = null; SN = null; SND = null; SMD = null; SMS = null;
  render();
  try{ feelScrollBack("home"); }catch(e){}
}
function ssnBack(){
  audio();
  const run = seasonStore().run;
  if(SSN_VIEW === "mclub"){ SSN_VIEW = "mset"; render(); ssnTop(); return; }
  if(SSN_VIEW === "level"){ SSN_VIEW = SSN_PICK.div ? "club" : "pick"; render(); return; }
  if(SSN_VIEW === "club"){ SSN_VIEW = "pick"; render(); try{ feelScrollBack("season:pick"); }catch(e){} return; }
  if((SSN_VIEW === "pick" || SSN_VIEW === "book") && run){ SSN_VIEW = "hub"; render(); return; }
  ssnClose();
}

/* ---------- the screen ---------- */
function ssnRender(st){
  /* a deck landing while a question is up calls render(): the question stays where it is, focus and clock with it */
  if(SSN_VIEW === "play" && SN && SN.q){ try{ if(st.querySelector("[data-snk='" + ssnPlayKey() + "']")){ b6Paper(true); return; } }catch(e){} }
  if(SSN_VIEW === "mplay" && SN && SN.mate && SN.q && !SN.cover){ try{ if(st.querySelector("[data-snk='m" + SN.R.r + "-" + SN.step + (SN.shown ? "s" : "q") + "']")){ b6Paper(true); return; } }catch(e){} }
  /* a name being typed on the mate set-up holds the redraw back, as Derby Duel's */
  if(SSN_VIEW === "mset" && SMS){ try{ const a = document.activeElement; if(a && a.classList && a.classList.contains("partyname") && st.querySelector(".sn-mset")){ b6Paper(true); return; } }catch(e){} }
  if(!SSN_DATA){ ssnLoad(); st.innerHTML = b4Page({ title: "Season", ctx: "One moment", back: "ssnClose()", cls: "snpage" }); return; }
  const s0 = seasonStore(), run = s0.run, mate = s0.mate || null;
  if(run) ssnAskDecks(run);
  if(mate) ssnAskDecks(mate);
  /* the mate season: the door opens the mode last used */
  if(SSN_VIEW === "hub" && s0.mode === "mate") SSN_VIEW = mate ? "mhub" : "mset";
  if(SSN_VIEW === "mplay" && !(SN && SN.mate)) SSN_VIEW = "mhub";
  if(SSN_VIEW === "mfull" && !SMD) SSN_VIEW = "mhub";
  if((SSN_VIEW === "mhub" || SSN_VIEW === "mend") && !mate) SSN_VIEW = "mset";
  if(SSN_VIEW === "mhub" && smOver(mate)) SSN_VIEW = "mend";
  if(SSN_VIEW === "mend" && !smOver(mate)) SSN_VIEW = "mhub";
  if((SSN_VIEW === "mset" || SSN_VIEW === "mclub") && !SMS) smInit();
  if(SSN_VIEW === "mclub" && !SMS.div) SSN_VIEW = "mset";
  if(/^m/.test(SSN_VIEW || "")){
    st.innerHTML = SSN_VIEW === "mplay" ? (SN.cover ? smCoverHTML() : smQHTML()) : SSN_VIEW === "mfull" ? smFullHTML() : SSN_VIEW === "mend" ? smEndHTML() : SSN_VIEW === "mhub" ? smHubHTML()
      : SSN_VIEW === "mclub" ? smClubHTML() : smSetHTML();
    ssnFill();
    if(SSN_VIEW === "mset" && typeof tgPlace === "function") tgPlace(st, ".snmnames", "season");   // Together: play for a league, right above the two names (index.html)
    if(!CLUBID) setTimeout(() => { if(SSN_VIEW && SSN_VIEW !== "mplay") render(); }, 600);
    if(SSN_VIEW === "mhub" && !ssnDecksIn(mate) && SSN_TRIES < 30){ SSN_TRIES++; setTimeout(() => { if(SSN_VIEW === "mhub") render(); }, 700); }
    return;
  }
  if(SSN_VIEW === "play" && !(SN && SN.q)) SSN_VIEW = "hub";
  if(SSN_VIEW === "full" && !SND) SSN_VIEW = "hub";
  if(SSN_VIEW === "hub" && !run) SSN_VIEW = "pick";
  if(SSN_VIEW === "hub" && ssnOver(run)) SSN_VIEW = "end";
  if(SSN_VIEW === "end" && !(run && ssnOver(run))) SSN_VIEW = run ? "hub" : "pick";
  if(SSN_VIEW === "club" && !SSN_PICK.div) SSN_VIEW = "pick";
  if(SSN_VIEW === "level" && !SSN_PICK.club) SSN_VIEW = "pick";
  /* a season that finished on another phone: it goes in the book before the page reads it */
  if(SSN_VIEW === "end"){ const s = seasonStore(), n = (s.done || []).length; ssnFile(s); if(s.done.length !== n) seasonSave(s); }
  st.innerHTML = SSN_VIEW === "play" ? ssnPlayHTML() : SSN_VIEW === "full" ? ssnFullHTML() : SSN_VIEW === "end" ? ssnEndHTML() : SSN_VIEW === "hub" ? ssnHubHTML() : SSN_VIEW === "book" ? ssnBookHTML()
    : SSN_VIEW === "club" ? ssnClubHTML() : SSN_VIEW === "level" ? ssnLevelHTML() : ssnPickHTML();
  ssnFill();
  if(!CLUBID) setTimeout(() => { if(SSN_VIEW && SSN_VIEW !== "play") render(); }, 600);
  if(SSN_VIEW === "hub" && !ssnDecksIn(run) && SSN_TRIES < 30){ SSN_TRIES++; setTimeout(() => { if(SSN_VIEW === "hub") render(); }, 700); }
}

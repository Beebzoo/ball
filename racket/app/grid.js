/* The tennis grid (round 6), on BALL's Tiki-Taka-Toe. A 3x3 grid: three rows and three columns of things a player
   can be (a nation, men or women, left-handed, a one-handed backhand, a former world No. 1, a major title, born in
   a decade…). Name a tennis player who fits both a square's row and its column.

   Three ways to play (#grid, the setup):
   - Grid of the day (#grid-day): the same grid for everyone, nine guesses for nine squares, a miss spends a guess.
     One go a day; the score is the squares filled, and a rare pick (from the lesser-known half of a square's right
     answers) shows on the board and in the share line.
   - Against the computer: noughts and crosses with names. Claim a square with a right name, three in a row wins, a
     wrong name loses the turn. A rare pick locks its square; once a match each side may steal an unlocked square of
     the other's with a rarer right name (further down the square's list). Three opponents: the Club player (easy
     grids, names the famous ones, sometimes wrong), the Tour pro, the Champion (hard grids, deep cuts, steals).
   - With a friend (#grid-friends): the same, one phone, a pass screen before each turn.

   The answers: the checked rows of app/data/players.json only (ans > 0, every field read against the player's own
   page, _data/players-check.md), so a square never accepts what the table can't vouch for. A player who is in the
   table but not checked is "not one we can vouch for": it costs nothing, try another. The grids are
   app/data/grids.json (_tools/grid-build.js): 120 of them, every square with at least two right answers, worked out
   by the build and again by _tests/round6-test.js. The day's grid walks the easy and medium ones in a fixed order.

   Saved: the day's grid per player under racket.grid ({ "YYYY-MM-DD": { "0": { gid, sq: [9 ids or null], miss: [ids],
   n, done, logged } } }, 400 days, sync). A match against the computer or a friend (round 7) is saved after every move
   under racket.live's "grid" (app/store.js R.live, a day, phone only): a reload or the arrow and the setup (and the
   home) offer "Carry on", back at the turn it was (a friend's behind the pass screen). BALL: id "grid", R.ball.XP.grid
   for the day, R.ball.XP.gridVs for a match (its id made at the start and kept in the save, so it logs once). */
(function(R){
  const T = R.T, KEY = "racket.grid", KEEP = 400, GUESSES = 9, CPU_MS = 1100;
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  /* the opponents: the level shown (R.rally.LEVELS), the grids they play, how they pick */
  const CPU = [{ lv: 0, grids: "easy", top: 5, miss: .2, best: .35, steal: false }, { lv: 2, grids: "medium", top: 12, miss: .08, best: .8, steal: true },
    { lv: 4, grids: "hard", top: 99, miss: .02, best: 1, steal: true, deep: .6 }];
  let G = null, loading = null;

  /* the criteria's tests (the same as _tools/grid-build.js) */
  const TEST = {
    nat: (r, id) => r.nat === id.slice(4), sex: (r, id) => r.sex === id.slice(4), hand: r => r.hand === "L", bh: r => r.bh === 1,
    rank: (r, id) => id === "no1" ? r.high === 1 : id === "top10" ? r.high <= 10 : r.high > 10,
    maj: (r, id) => id === "maj" ? r.maj >= 1 : id === "maj5" ? r.maj >= 5 : r.maj === 0,
    born: (r, id) => { const d = +id.slice(1); return r.born >= d && r.born < d + 10; }
  };
  function load(){
    if(G) return Promise.resolve(G);
    return loading = loading || Promise.all([R.gp.load(), fetch("app/data/grids.json", { cache: "no-cache" }).then(r => { if(!r.ok) throw new Error("grids"); return r.json(); })]).then(([P, j]) => {
      G = { crit: new Map(j.crit.map(c => [c.id, c])), grids: j.grids, byId: new Map(j.grids.map(g => [g.id, g])), min: j.min, cache: new Map() };
      /* the day's walk: the easy and medium grids in one fixed order */
      const k = g => R.qs.fnv("racket-grid:" + g.id);
      G.days = j.grids.filter(g => g.lv !== "hard").sort((a, b) => k(a) - k(b) || (a.id < b.id ? -1 : 1));
      return G;
    }).catch(e => { loading = null; throw e; });
  }
  const crit = id => G.crit.get(id);
  const fits = (r, id) => { const c = crit(id); return !!(c && TEST[c.fam] && TEST[c.fam](r, id)); };
  const cats = (g, cell) => [g.rows[Math.floor(cell / 3)], g.cols[cell % 3]];
  /* a square's right answers: the checked rows that fit both, best-known first (the table's own order) */
  function answers(g, cell){
    const key = g.id + ":" + cell;
    if(!G.cache.has(key)){ const [a, b] = cats(g, cell); G.cache.set(key, R.gp.data.rows.filter(r => r.ans > 0 && fits(r, a) && fits(r, b))); }
    return G.cache.get(key);
  }
  /* a right pick's place in its square: rk 0 is the best-known; rare from the lesser-known half */
  function rarity(g, cell, id){
    const a = answers(g, cell), rk = a.findIndex(r => r.id === id), n = a.length;
    return { rk, n, rare: rk >= 0 && n >= 2 && rk >= Math.ceil(n / 2) };
  }
  /* what a name does in a square: "ok" (right), "no" (in the table, checked, doesn't fit), "unsure" (in the table but
     not checked: can't be vouched for either way), "unknown" (not in the table) */
  function judge(g, cell, id){
    const r = R.gp.data.byId.get(id);
    if(!r) return "unknown";
    if(!(r.ans > 0)) return "unsure";
    return answers(g, cell).some(x => x.id === id) ? "ok" : "no";
  }
  const label = id => { const c = crit(id); return c ? T(c.en, c.nl) : id; };
  const cross = (g, cell) => cats(g, cell).map(label).join(" × ");

  /* ---------- the grid of the day ---------- */
  function daily(date){ const n = R.qs.dayNo(date), L = G.days.length; return G.days[((n % L) + L) % L]; }
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch(e){ return {}; } };
  function write(date, p, v){
    const all = read(); (all[date] = all[date] || {})[p] = v;
    const days = Object.keys(all).sort(); while(days.length > KEEP) delete all[days.shift()];
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e){}
  }
  const get = (date, p) => (read()[date] || {})[p == null ? R.store.me : p] || null;
  /* the day's grid is saved with the first guess, so a rebuilt set can't change a day that's been played */
  const dayGrid = (date, p) => { const v = get(date, p); return (v && G.byId.get(v.gid)) || daily(date); };
  /* one guess: cell, the player's id. Costs a guess unless it is "unsure", "unknown", "used", a filled square or done */
  function guess(date, cell, id, p){
    if(p == null) p = R.store.me;
    const g = dayGrid(date, p), v = get(date, p) || { gid: g.id, sq: Array(9).fill(null), miss: [], n: 0, done: false };
    if(v.done) return { ok: false, why: "done" };
    if(cell < 0 || cell > 8 || v.sq[cell]) return { ok: false, why: "taken" };
    const j = judge(g, cell, id);
    if(j === "unknown" || j === "unsure") return { ok: false, why: j };
    if(v.sq.includes(id)) return { ok: false, why: "used" };
    if(!v.n) R.ball.event("game_start", { game: "grid", mode: "daily" });
    v.n++;
    if(j === "ok") v.sq[cell] = id; else v.miss.push(id);
    if(v.n >= GUESSES || v.sq.every(Boolean)) v.done = true;
    write(date, p, v);
    if(v.done) logDay(date, v, p);
    return { ok: j === "ok", why: j === "ok" ? null : "wrong", done: v.done };
  }
  const score = (g, v) => { const f = v.sq.filter(Boolean).length, rare = v.sq.filter((id, c) => id && rarity(g, c, id).rare).length; return { f, rare }; };
  function logDay(date, v, p){
    if(v.logged) return;
    const g = G.byId.get(v.gid), s = score(g, v);
    R.ball.log("grid", { score: s.f, max: 9, mode: "daily", xp: R.ball.XP.grid(s.f, s.rare), id: "grid-" + date, detail: { date, rare: s.rare, guesses: v.n },
      label: "Tennis grid of the day · " + s.f + " of 9" + (s.rare ? " · " + s.rare + " rare" : "") }, p);
    R.ball.event("game_finish", { game: "grid", mode: "daily", filled: s.f, rare: s.rare });
    v.logged = true; write(date, p, v);
  }
  const dkey = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  function stats(p){
    const all = read(); let played = 0, full = 0;
    for(const d in all){ const v = all[d][p]; if(v && v.done){ played++; if(v.sq.every(Boolean)) full++; } }
    let streak = 0; const day = new Date();
    for(let i = 0; i < KEEP; i++){ const v = all[dkey(day)] && all[dkey(day)][p]; if(v && v.done) streak++; else if(i > 0) break; day.setDate(day.getDate() - 1); }
    return { played, full, streak };
  }
  /* the share line: a row of the grid a line, green right, yellow a rare one, black empty */
  function text(v, date){
    const g = G.byId.get(v.gid), s = score(g, v), day = new Date(date + "T12:00:00").toLocaleDateString(R.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "short" });
    const sq = c => !v.sq[c] ? "⬛" : rarity(g, c, v.sq[c]).rare ? "\u{1F7E8}" : "\u{1F7E9}";
    return "RACKET " + T("Tennis grid", "Tennisraster") + " · " + day + "\n" + [0, 1, 2].map(r => [0, 1, 2].map(k => sq(r * 3 + k)).join("")).join("\n") + "\n" + s.f + "/9" + (s.rare ? " · " + s.rare + T(" rare", " zeldzaam") : "");
  }

  /* ---------- a match: noughts and crosses with names (no DOM: _tests/round6-test.js) ---------- */
  function create(g, o){
    o = o || {};
    return { gid: g.id, g, board: Array(9).fill(null), turn: o.first || 0, used: [], steals: [1, 1], vs: o.vs || "cpu", cpu: o.cpu || 0, picks: [], done: null, line: null, moves: 0, last: null };
  }
  function lineOf(board){
    for(const l of LINES){ const a = board[l[0]]; if(a && l.every(c => board[c] && board[c].who === a.who)) return { who: a.who, line: l }; }
    return null;
  }
  /* nobody can take an empty square any more (each one's right answers all used): the board is stuck */
  const open = (m, c) => !m.board[c] && answers(m.g, c).some(r => !m.used.includes(r.id));
  const stuck = m => ![0, 1, 2, 3, 4, 5, 6, 7, 8].some(c => open(m, c));
  function after(m, who, res){
    m.moves++;
    const l = lineOf(m.board);
    if(l){ m.done = l.who; m.line = l.line; return Object.assign(res, { win: l.who }); }
    if(m.board.every(Boolean) || stuck(m)){ m.done = "draw"; return Object.assign(res, { draw: true }); }
    m.turn = 1 - who;
    return res;
  }
  /* the side to move names id for an empty square */
  function claim(m, cell, id){
    if(m.done != null) return { ok: false, why: "over" };
    if(m.board[cell]) return { ok: false, why: "taken" };
    const j = judge(m.g, cell, id);
    if(j === "unknown" || j === "unsure") return { ok: false, why: j, keep: true };
    if(m.used.includes(id)) return { ok: false, why: "used", keep: true };
    const who = m.turn;
    if(j !== "ok"){ m.last = { who, cell, id, ok: false }; m.picks.push(m.last); m.moves++; m.turn = 1 - who; return { ok: false, why: "wrong" }; }
    const q = rarity(m.g, cell, id);
    m.board[cell] = { who, id, rk: q.rk, n: q.n, rare: q.rare };
    m.used.push(id); m.last = { who, cell, id, ok: true, rare: q.rare }; m.picks.push(m.last);
    return after(m, who, { ok: true, rare: q.rare, rk: q.rk, n: q.n });
  }
  /* THE STEAL: an opponent's square that isn't locked (rare), once a match, with a right name further down its list.
     Spent whether it works or not; a failed steal costs the turn */
  function steal(m, cell, id){
    if(m.done != null) return { ok: false, why: "over" };
    const who = m.turn, sq = m.board[cell];
    if(!sq || sq.who === who) return { ok: false, why: "not theirs", keep: true };
    if(sq.rare) return { ok: false, why: "locked", keep: true };
    if(m.steals[who] < 1) return { ok: false, why: "none left", keep: true };
    const j = judge(m.g, cell, id);
    if(j === "unknown" || j === "unsure") return { ok: false, why: j, keep: true };
    if(m.used.includes(id)) return { ok: false, why: "used", keep: true };
    m.steals[who]--;
    const q = j === "ok" ? rarity(m.g, cell, id) : null, won = !!q && q.rk > sq.rk;
    m.last = { who, cell, id, ok: won, steal: true, from: sq.id }; m.picks.push(m.last);
    if(!won){ m.moves++; m.turn = 1 - who; return { ok: false, why: j === "ok" ? "commoner" : "wrong" }; }
    m.board[cell] = { who, id, rk: q.rk, n: q.n, rare: q.rare };
    m.used.push(id);
    return after(m, who, { ok: true, steal: true, rare: q.rare });
  }
  function pass(m){ if(m.done != null) return; m.last = { who: m.turn, pass: true }; m.picks.push(m.last); m.moves++; m.turn = 1 - m.turn; }
  /* the computer's move: { kind: "claim" | "steal", cell, id }, null when there is nothing to do (it passes) */
  function cpuMove(m, rnd){
    const R0 = rnd || Math.random, me = m.turn, op = 1 - me, L = CPU[m.cpu] || CPU[0];
    const unused = c => answers(m.g, c).filter(r => !m.used.includes(r.id));
    const pickOf = a => a[Math.floor(R0() * a.length)];
    const own = (c, w) => m.board[c] && m.board[c].who === w;
    const state = l => ({ mine: l.filter(c => own(c, me)).length, theirs: l.filter(c => own(c, op)).length });
    /* a square's worth: a line to finish, a line to stop, a line to build; the middle, then the corners */
    const worth = c => { let v = 0;
      for(const l of LINES) if(l.includes(c)){ const s = state(l);
        if(s.mine === 2 && !s.theirs) v += 1000; else if(s.theirs === 2 && !s.mine) v += 400; else if(!s.theirs) v += 10 + 15 * s.mine; else if(!s.mine) v += 4; }
      return v + (c === 4 ? 4 : c % 2 === 0 ? 2 : 0); };
    const empties = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(c => !m.board[c] && unused(c).length);
    const ranked = empties.map(c => ({ c, v: worth(c) })).sort((a, b) => b.v - a.v), best = ranked.length ? ranked[0].v : -1;
    /* THE STEAL: to finish a line it can't finish with an empty square */
    if(L.steal && m.steals[me] > 0 && best < 1000){
      for(const l of LINES){ const s = state(l);
        if(s.mine === 2 && s.theirs === 1){ const c = l.find(x => own(x, op)), sq = m.board[c];
          if(!sq.rare){ const r = unused(c).filter(x => answers(m.g, c).indexOf(x) > sq.rk); if(r.length) return { kind: "steal", cell: c, id: r[Math.min(r.length - 1, 2)].id }; } } }
    }
    if(!ranked.length) return null;
    const cell = R0() < L.best ? pickOf(ranked.filter(x => x.v === best)).c : pickOf(ranked).c;
    /* A MISS now and then: a well-known checked player from the same row who doesn't fit the column */
    if(R0() < L.miss){
      const row = Math.floor(cell / 3), fit = new Set(answers(m.g, cell).map(r => r.id));
      for(const k of [0, 1, 2].filter(k => k !== cell % 3)){
        const wrong = answers(m.g, row * 3 + k).find(r => !fit.has(r.id) && !m.used.includes(r.id));
        if(wrong) return { kind: "claim", cell, id: wrong.id, miss: true };
      }
    }
    const u = unused(cell);
    let id;
    if(L.deep && R0() < L.deep){ const deep = u.filter(r => rarity(m.g, cell, r.id).rare); id = (deep.length ? pickOf(deep) : pickOf(u)).id; }
    else id = pickOf(u.slice(0, L.top)).id;
    return { kind: "claim", cell, id };
  }
  /* a grid for a match: the opponent's level of grids, not the day's, not the last few played */
  let recent = [];
  function forMatch(lv, rnd){
    const pool = G.grids.filter(g => g.lv === lv && !recent.includes(g.id)), from = pool.length ? pool : G.grids.filter(g => g.lv === lv);
    const g = from[Math.floor((rnd || Math.random)() * from.length)];
    recent = recent.concat(g.id).slice(-12);
    return g;
  }
  const squares = (m, who) => m.board.filter(s => s && s.who === who).length;

  R.gridR = { KEY, LINES, CPU, GUESSES, TEST, load, fits, cats, answers, rarity, judge, cross, daily, dayGrid, guess, get, read, stats, score, text,
    create, claim, steal, pass, cpuMove, lineOf, stuck, forMatch, squares, get data(){ return G; } };

  /* ---------- the screen ---------- */
  const esc = s => R.esc(s);
  const surname = n => { const w = String(n).trim().split(/\s+/); return w.length > 1 ? w.slice(1).join(" ") : w[0]; };
  /* the size a surname needs in its square (app/style.css): its longest word, M and W counted wider; longer names wrap between words */
  const fitN = s => Math.max(...String(s).split(/[\s-]+/).map(w => w.length + 0.5 * (w.match(/[MWmw]/g) || []).length));
  const FL = id => id.startsWith("nat-") ? R.flag(id.slice(4)) : "";

  R.grid = function(el){
    let alive = true, M = null, sel = null, mode = "claim", msg = "", typed = "", who = [R.store.me, null], cpuT = null, holder = null;
    const me = R.store.me, date = R.qs.today(), nm = i => R.store.players[i] || "?";
    const later = (f, ms) => { const t = setTimeout(() => { if(alive) f(); }, ms); return t; };
    const sub = location.hash.slice(1).split("-")[1] || "";
    let pick = null;
    try { pick = JSON.parse(localStorage.getItem("racket.match") || "{}").friend; } catch(e){}
    let opp = 1;
    try { const o = JSON.parse(localStorage.getItem(KEY + ".pref") || "null"); if(o && CPU[o.cpu]) opp = o.cpu; } catch(e){}
    const bar = (ctx, right) => R.glow() + '<div class="g-top hs-gbar"><a class="back hs-back" href="#play" aria-label="Menu" id="back">' + R.chev + '</a><b class="hs-gtitle">' + T("Tennis grid", "Tennisraster") + (ctx ? '<small class="hs-gctx">' + ctx + "</small>" : "") + "</b>" + (right || "<span></span>") + "</div>";
    el.innerHTML = bar(T("Loading", "Laden")) + '<div class="g-body">' + R.skel("daily", T("Drawing the grid…", "Het raster tekenen…")) + "</div>";
    load().then(() => { if(!alive) return; sub === "day" ? day() : setup(); }).catch(() => { if(alive) el.querySelector(".g-body").innerHTML = '<p class="empty hs-card quiet">' + T("The grid won’t load. Try again in a moment.", "Het raster laadt niet. Probeer het zo nog eens.") + "</p>"; });

    /* the board: the column heads, then each row's head and its three squares */
    function boardHtml(g, cellOf, o){
      o = o || {};
      const head = id => '<span class="gr-h">' + FL(id) + '<b style="--n:' + fitN(label(id)) + '">' + esc(label(id)) + "</b></span>";
      let h = '<div class="gr-board' + (o.cls ? " " + o.cls : "") + '"><span class="gr-corner" aria-hidden="true">' + '<i class="ballico"></i>' + "</span>" + g.cols.map(head).join("");
      for(let r = 0; r < 3; r++){ h += head(g.rows[r]); for(let k = 0; k < 3; k++){ const c = r * 3 + k; h += cellOf(c); } }
      return h + "</div>";
    }
    const sqHtml = (g, c, s, extra) => {
      const p = s && R.gp.data.byId.get(s.id);
      return '<button type="button" class="gr-sq' + (s ? " got p" + s.who : "") + (s && s.rare ? " rare" : "") + (sel === c ? " sel" : "") + (extra || "") + '" data-c="' + c + '" aria-label="' + esc(cross(g, c)) + '">' +
        (p ? '<b style="--n:' + fitN(surname(p.name)) + '">' + esc(surname(p.name)) + "</b>" + (s.rare ? '<small class="gr-rare">' + T("rare", "zeldzaam") + "</small>" : "") : '<i aria-hidden="true">+</i>') + "</button>";
    };
    /* the name box: suggestions from the whole table as you type (accents folded), a tap on one names them */
    function nameBox(ph){
      return '<div class="gp-sug" id="sug" role="listbox"></div>' + (msg ? '<p class="gp-msg" role="status">' + msg + "</p>" : "") +
        '<form class="gp-acts" id="gf"><input id="gq" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="' + ph + '" aria-label="' + T("Player name", "Naam van de speler") + '" value="' + esc(typed) + '"><button class="go hs-btn" id="gb">' + T("Name", "Noem") + "</button></form>";
    }
    function wireBox(done){
      const inp = el.querySelector("#gq"); if(!inp) return;
      const list = () => {
        const box = el.querySelector("#sug"); if(!box) return;
        box.innerHTML = R.gp.search(typed, 5).map(r => '<button type="button" class="gp-opt" role="option" data-id="' + r.id + '"><b class="gp-nat">' + esc(r.nat) + "</b><span><b>" + esc(r.name) + "</b><small>" + (r.sex === "w" ? T("Women", "Dames") : T("Men", "Heren")) + " · " + T("born ", "geboren ") + r.born + "</small></span></button>").join("");
        box.querySelectorAll(".gp-opt").forEach(b => b.onclick = () => { typed = ""; R.sfx.tick(); done(b.dataset.id); });
      };
      inp.oninput = () => { typed = inp.value; list(); };
      el.querySelector("#gf").onsubmit = e => {
        e.preventDefault();
        const hits = R.gp.search(typed, 50), f = R.gp.fold(typed);
        if(!f){ msg = T("Type a name first.", "Typ eerst een naam."); return done(null); }
        const exact = hits.filter(r => R.gp.fold(r.name) === f);
        if(exact.length === 1 || hits.length === 1){ typed = ""; return done((exact[0] || hits[0]).id); }
        msg = hits.length ? T("Which one? Pick from the list.", "Welke? Kies uit de lijst.") : T("Not in the game: try another player.", "Niet in het spel: probeer een andere speler.");
        done(null);
      };
      if(typed) list();
    }
    const why = (r, id) => { const p = id && R.gp.data.byId.get(id), n = p ? esc(p.name) : "";
      return r.why === "unsure" ? n + T(" is in the game, but not one we can vouch for here. Try another, it costs nothing.", " staat in het spel, maar daar kunnen we hier niet voor instaan. Probeer een ander, het kost niets.") :
        r.why === "used" ? n + T(" is on the grid already.", " staat al in het raster.") : r.why === "unknown" ? T("Not in the game: try another player.", "Niet in het spel: probeer een andere speler.") : ""; };

    /* ---------- the setup ---------- */
    function setup(){
      clearTimeout(cpuT); M = null; sel = null; msg = ""; typed = "";
      const g = dayGrid(date), v = get(date), S = stats(me), others = R.store.players.map((p, i) => i).filter(i => i !== me), sv = saved();
      const svSq = w => sv.M.board.filter(x => x && x.who === w).length;
      if(!others.includes(pick)) pick = others[0];
      const dayLine = v && v.done ? T("Done today: ", "Vandaag gespeeld: ") + score(g, v).f + T(" of 9", " van 9") : v && v.n ? T("Guess ", "Poging ") + (v.n + 1) + T(" of 9", " van 9") : T("Nine squares, nine guesses", "Negen vakjes, negen pogingen");
      el.innerHTML = bar(T("Name a player who fits", "Noem een speler die past")) + '<div class="g-body gr-set">' +
        '<div class="m-head hs-photo">' + R.photo("match-head", "a-net") + '<h1 class="g-h">' + T("Tennis grid", "Tennisraster") + "</h1><p>" + T("Three rows, three columns. Name a player who fits <b>both</b> to take the square.", "Drie rijen, drie kolommen. Noem een speler die bij <b>allebei</b> past en het vakje is van jou.") + "</p></div>" +
        (sv ? R.live.card(esc(nm(sv.who[0])) + T(" v ", " tegen ") + esc(sv.M.vs === "cpu" ? R.L(R.rally.LEVELS[CPU[sv.M.cpu].lv]) : nm(sv.who[1])) + " · " + svSq(0) + "–" + svSq(1) + T(" squares", " vakjes")) : "") +
        '<a class="gr-day hs-card' + (v && v.done ? " done" : "") + '" href="#grid-day"><span class="gr-mini" aria-hidden="true">' + "<i></i>".repeat(9) + "</span><span><small>" + T("Grid of the day", "Raster van de dag") + "</small><b>" + dayLine + "</b><em>" +
          T("The same grid for everyone", "Hetzelfde raster voor iedereen") + (S.streak ? " · " + S.streak + " " + (S.streak === 1 ? T("day", "dag") : T("days", "dagen")) : "") + '</em></span><i class="gp-go">›</i></a>' +
        '<h2 class="sub-h">' + T("Against the computer", "Tegen de computer") + '</h2><div class="gr-cpu">' + CPU.map((c, i) => '<button type="button" data-i="' + i + '"' + (i === opp ? ' class="on"' : "") + "><b>" + esc(R.L(R.rally.LEVELS[c.lv])) + "</b><span>" +
          [T("Easy grids, the famous names", "Makkelijke rasters, de bekende namen"), T("Harder grids, goes for lines", "Lastigere rasters, speelt op rijen"), T("Hard grids, rare names and steals", "Moeilijke rasters, zeldzame namen, steelt vakjes")][i] + "</span></button>").join("") + "</div>" +
        '<button class="go hs-btn" id="gocpu">' + T("Play the computer", "Speel tegen de computer") + "</button>" +
        '<h2 class="sub-h" id="fr-h">' + T("With a friend", "Met een vriend") + '</h2><div id="pick"></div><button class="go hs-btn dark" id="gofr">' + T("Play on one phone", "Speel op één telefoon") + "</button>" +
        '<div class="hs-rows m-how"><button class="hs-row" id="how" type="button"><span>' + T("How to play", "Zo speel je") + "<small>" + T("Squares, lines, rare names and the steal", "Vakjes, rijen, zeldzame namen en stelen") + "</small></span></button></div></div>";
      el.querySelectorAll(".gr-cpu button").forEach(b => b.onclick = () => { opp = +b.dataset.i; try { localStorage.setItem(KEY + ".pref", JSON.stringify({ cpu: opp })); } catch(e){} R.sfx.tick(); setup(); });
      const box = el.querySelector("#pick"), gofr = el.querySelector("#gofr");
      if(!others.length){
        box.innerHTML = '<div id="fr"></div><p class="hint">' + T("Two players, one phone. Who are you playing?", "Twee spelers, één telefoon. Tegen wie speel je?") + "</p>";
        R.addForm(box.querySelector("#fr"), T("Your friend’s name", "Naam van je vriend"), i => { pick = i; setup(); });
      } else {
        box.innerHTML = '<div class="players fr">' + others.map(i => '<button data-i="' + i + '"' + (i === pick ? ' class="on"' : "") + ">" + R.av(i) + "<b>" + esc(nm(i)) + "</b><span>" + (i === pick ? T("plays", "speelt") : T("pick", "kies")) + "</span></button>").join("") + "</div>";
        box.querySelectorAll("button").forEach(b => b.onclick = () => { pick = +b.dataset.i; R.sfx.tick(); setup(); });
      }
      gofr.disabled = pick == null;
      el.querySelector("#gocpu").onclick = () => { R.sfx.unlock(); start("cpu"); };
      gofr.onclick = () => { R.sfx.unlock(); start("friend"); };
      el.querySelector("#how").onclick = howSheet;
      if(sv) el.querySelector("#carry").onclick = () => { R.sfx.unlock(); resume(sv); };
      /* #grid-friends opens at the friend's part, unless a game is waiting at the top */
      if(sub === "friends" && !sv){ const h = el.querySelector("#fr-h"); if(h && h.scrollIntoView) h.scrollIntoView({ block: "start" }); }
      R.fx.stagger(el.querySelector(".g-body"), ".m-head, .m-live, .gr-day, .sub-h, .gr-cpu, #gocpu, #pick, #gofr, .m-how", 0);
    }
    /* ---------- a match left part-way (round 7) ---------- */
    const KEEP_M = ["id", "gid", "board", "turn", "used", "steals", "vs", "cpu", "picks", "done", "line", "moves", "last"];
    function saved(){
      const v = R.live.get("grid"), m = v && v.M;
      if(!m || !G.byId.get(m.gid) || !Array.isArray(m.board) || m.board.length !== 9 || !Array.isArray(v.who)) return null;
      const ok = m.vs === "cpu" ? Number.isInteger(v.who[0]) && v.who[0] >= 0 && v.who[0] < R.store.players.length && !!CPU[m.cpu] : R.live.players(v.who);
      return ok ? v : null;
    }
    const save = () => { const m = {}; KEEP_M.forEach(k => m[k] = M[k]); R.live.put("grid", { who, M: m }); };
    function resume(v){
      const g = G.byId.get(v.M.gid);
      M = Object.assign(create(g, { vs: v.M.vs, cpu: v.M.cpu }), v.M, { g });
      who = v.who.slice(); sel = null; mode = "claim"; msg = ""; typed = ""; holder = M.vs === "cpu" ? who[0] : null;
      /* a game on again: a level-up card waits for its end, as after game_start (no second start for BALL) */
      if(R.prog && R.prog.hold) R.prog.hold(true);
      turn();
    }
    const howSheet = () => R.sheet("<h2>" + T("Tennis grid", "Tennisraster") + '</h2><div class="how">' + R.howGrid().map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>", "howsheet");

    /* ---------- the grid of the day ---------- */
    function day(){
      const v = get(date), g = dayGrid(date);
      if(v && v.done) return dayEnd(false);
      const n = v ? v.n : 0, sq = v ? v.sq : Array(9).fill(null);
      if(sel != null && sq[sel]) sel = null;
      M = null;
      el.innerHTML = bar(T("Grid of the day", "Raster van de dag")) + '<div class="g-body gr">' +
        boardHtml(g, c => sqHtml(g, c, sq[c] ? { id: sq[c], who: 0, rare: rarity(g, c, sq[c]).rare } : null)) +
        '<p class="gr-left hs-meta">' + '<span class="gr-dots" aria-hidden="true">' + Array.from({ length: GUESSES }, (_, i) => "<i" + (i < n ? ' class="used"' : "") + "></i>").join("") + "</span>" + (GUESSES - n) + T(" of 9 guesses left. A miss spends one.", " van 9 pogingen over. Een misser kost er één.") + "</p>" +
        (sel == null ? '<p class="gr-say hs-card quiet">' + T("Tap a square, then name a player who fits its row and its column.", "Tik een vakje aan en noem een speler die bij de rij én de kolom past.") + (msg ? "<br><b>" + msg + "</b>" : "") + "</p>" :
          '<p class="gr-want"><b>' + esc(cross(g, sel)) + "</b></p>" + nameBox(T("Type a player", "Typ een speler"))) +
        '<div class="hs-rows m-how"><button class="hs-row" id="how" type="button"><span>' + T("How to play", "Zo speel je") + "<small>" + T("Nine guesses, rare names", "Negen pogingen, zeldzame namen") + "</small></span></button></div></div>";
      el.querySelector("#how").onclick = howSheet;
      el.querySelectorAll(".gr-sq").forEach(b => b.onclick = () => { const c = +b.dataset.c; if(sq[c]) return; sel = sel === c ? null : c; msg = ""; R.sfx.tick(); day(); if(sel != null){ const q = el.querySelector("#gq"); if(q) q.focus({ preventScroll: true }); } });
      wireBox(id => {
        if(!id) return day();
        const r = guess(date, sel, id);
        if(r.ok){ R.sfx.good(); R.fx.buzz(10); msg = ""; sel = null; }
        else if(r.why === "wrong"){ R.sfx.bad(); R.fx.buzz(20); const p = R.gp.data.byId.get(id); msg = esc(p.name) + T(" doesn’t fit ", " past niet bij ") + esc(cross(g, sel)) + "."; }
        else { msg = why(r, id); return day(); }
        if(r.done) return later(() => dayEnd(true), 500);
        day();
        if(sel != null){ const q = el.querySelector("#gq"); if(q) q.focus({ preventScroll: true }); }
      });
    }
    function dayEnd(fresh){
      const v = get(date), g = G.byId.get(v.gid), s = score(g, v), S = stats(me);
      el.innerHTML = bar(T("Grid of the day", "Raster van de dag") + " · " + T("done", "klaar")) + '<div class="g-body end gr">' +
        '<div class="dq-res ' + (s.f >= 6 ? "ok" : "no") + '"><b>' + s.f + T(" of 9", " van 9") + "</b><span>" + (s.f === 9 ? T("The whole grid!", "Het hele raster!") : s.f >= 6 ? T("Well played.", "Goed gespeeld.") : T("A tough one today.", "Een lastige vandaag.")) + (s.rare ? " " + s.rare + T(" rare.", " zeldzaam.") : "") + "</span></div>" +
        boardHtml(g, c => sqHtml(g, c, v.sq[c] ? { id: v.sq[c], who: 0, rare: rarity(g, c, v.sq[c]).rare } : null, " shown")) +
        '<p class="hs-meta gr-tap">' + T("Tap a square for its answers.", "Tik een vakje voor de antwoorden.") + "</p>" +
        '<div class="facts dq-facts"><div><b>' + S.streak + "</b><span>" + (S.streak === 1 ? T("day in a row", "dag op rij") : T("days in a row", "dagen op rij")) + "</span></div><div><b>" + S.full + "<small>/" + S.played + "</small></b><span>" + T("full grids", "volle rasters") + "</span></div></div>" +
        '<p class="note">' + T("A new grid tomorrow. Answers: players checked against their own pages, as of ", "Morgen een nieuw raster. Antwoorden: spelers die we op hun eigen pagina hebben nagelezen, per ") + esc(R.gp.data.asof) + ".</p>" +
        '<div class="end-go">' + R.share.button(true) + '<a class="go ghost hs-btn dark" href="#grid">' + T("Play a match", "Speel een partij") + "</a></div></div>";
      el.querySelectorAll(".gr-sq").forEach(b => b.onclick = () => showAnswers(g, +b.dataset.c, v.sq[+b.dataset.c]));
      R.share.wire(el.querySelector(".share-btn"), () => R.share.grid(v, date));
      R.fx.stagger(el.querySelector(".g-body"), ".dq-res, .gr-board, .gr-tap, .facts, .note, .end-go", 0);
      if(fresh){ if(s.f >= 6){ R.sfx.applause(1); later(() => R.fx.party(), 250); } else R.sfx.aww(); }
    }
    /* a square's right answers, best-known first; yours marked */
    function showAnswers(g, c, mine){
      const a = answers(g, c);
      R.sheet("<h2>" + esc(cross(g, c)) + '</h2><p class="hs-meta">' + a.length + T(" right answers, best-known first.", " goede antwoorden, de bekendste eerst.") + (mine ? " " + T("Yours: ", "Die van jou: ") + "<b>" + esc(R.gp.data.byId.get(mine).name) + "</b>, " + (rarity(g, c, mine).rk + 1) + T(" of ", " van ") + a.length + "." : "") + "</p>" +
        '<ol class="gr-ans">' + a.map(r => "<li" + (r.id === mine ? ' class="mine"' : "") + ">" + esc(r.name) + " <small>" + esc(r.nat) + " · " + r.born + "</small></li>").join("") + "</ol>", "howsheet");
    }

    /* ---------- a match ---------- */
    function start(vs){
      const lvl = vs === "cpu" ? CPU[opp].grids : "easy";
      who = [me, vs === "cpu" ? null : pick];
      M = create(forMatch(vs === "cpu" ? lvl : Math.random() < .5 ? "easy" : "medium"), { vs, cpu: opp, first: vs === "cpu" ? 0 : Math.random() < .5 ? 0 : 1 });
      sel = null; mode = "claim"; msg = ""; typed = ""; holder = vs === "cpu" ? me : null; M.id = "grid-" + Date.now().toString(36);
      R.ball.event("game_start", { game: "grid", mode: vs === "cpu" ? "cpu" : "friends", level: vs === "cpu" ? R.ball.LEVEL[CPU[opp].lv] : null, grid: M.gid });
      turn();
    }
    const pname = i => M.vs === "cpu" && i === 1 ? R.L(R.rally.LEVELS[CPU[M.cpu].lv]) : nm(who[i]);
    const pfirst = i => esc(String(pname(i)).split(" ")[0]);
    function head(){
      return '<div class="gr-score">' + [0, 1].map(i => '<div class="gr-pl p' + i + (M.done == null && M.turn === i ? " on" : "") + (M.done === i ? " won" : "") + '">' + (M.vs === "cpu" && i === 1 ? '<i class="av p1">' + esc(pname(1).charAt(0)) + "</i>" : R.av(who[i])) +
        "<b>" + esc(pname(i)) + "</b><span>" + squares(M, i) + '</span><small title="' + T("steal left", "mag nog stelen") + '">' + (M.steals[i] ? T("steal", "kan stelen") : "") + "</small></div>").join("") + "</div>";
    }
    function stopper(){
      const b = el.querySelector("#back"); let sure = 0;
      b.onclick = e => {
        if(sure) return;
        e.preventDefault(); b.classList.add("sure"); b.setAttribute("aria-label", T("Leave? Tap again", "Weg? Tik nog eens")); R.fx.buzz(10);
        const l = el.querySelector(".dd-leave"); if(l) l.hidden = false;
        sure = setTimeout(() => { sure = 0; b.classList.remove("sure"); const x = el.querySelector(".dd-leave"); if(x) x.hidden = true; }, 3000);
      };
    }
    function turn(){
      clearTimeout(cpuT);
      /* after every move (and the start): the match as it stands, for a reload */
      if(!M.ended) save();
      /* over: the board stays a beat, but nothing on it answers (a tap mustn't bring a second end or log) */
      if(M.done != null){
        if(M.ending) return;
        M.ending = true; el.querySelectorAll(".gr-sq, #pass, #gq, #gb").forEach(b => b.disabled = true);
        later(end, 900); return;
      }
      const t = M.turn, cpuGo = M.vs === "cpu" && t === 1;
      /* friends: the phone goes over before each turn */
      if(M.vs === "friend" && holder !== who[t]){
        el.innerHTML = bar(pfirst(0) + " v " + pfirst(1)) + '<div class="g-body gr">' + head() + '<p class="dd-leave hs-meta" hidden>' + T("Tap the arrow again to leave. You can carry on later.", "Tik nog eens op de pijl om te stoppen. Je kunt later verder.") + "</p>" +
          lastLine() + '<div class="dd-pass hs-card"><p class="pass">' + T("Phone to ", "Telefoon naar ") + "<b>" + esc(pname(t)) + "</b></p><p class=\"hint\">" + T("Your turn: take a square, steal one, or pass.", "Jouw beurt: pak een vakje, steel er een of pas.") + "</p>" +
          '<button class="go hs-btn" id="ready">' + R.av(who[t]) + T("I’m ready", "Ik ben er klaar voor") + "</button></div></div>";
        stopper();
        el.querySelector("#ready").onclick = () => { holder = who[t]; R.sfx.tick(); turn(); };
        return;
      }
      const g = M.g, canSteal = !cpuGo && M.steals[t] > 0;
      el.innerHTML = bar(cpuGo ? pfirst(1) + T(" is thinking", " denkt na") : esc(pname(t)) + T(" to play", " is aan de beurt")) + '<div class="g-body gr">' + head() + '<p class="dd-leave hs-meta" hidden>' + T("Tap the arrow again to leave. You can carry on later.", "Tik nog eens op de pijl om te stoppen. Je kunt later verder.") + "</p>" +
        boardHtml(g, c => sqHtml(g, c, M.board[c], M.board[c] && M.board[c].who !== t && !M.board[c].rare && canSteal ? " can-steal" : ""), { cls: cpuGo ? "wait" : "" }) + lastLine() +
        (cpuGo ? '<p class="gr-say hs-card quiet">' + pfirst(1) + T(" is picking a square…", " kiest een vakje…") + "</p>" :
          sel == null ? '<p class="gr-say hs-card quiet">' + T("Tap an empty square and name a player who fits it.", "Tik een leeg vakje aan en noem een speler die past.") + (canSteal ? " " + T("Or tap one of the other side’s squares to steal it with a rarer name (once a match).", "Of tik een vakje van de ander aan om het te stelen met een zeldzamere naam (één keer per partij).") : "") + (msg ? "<br><b>" + msg + "</b>" : "") + "</p>" :
          '<p class="gr-want">' + (mode === "steal" ? '<span class="hs-pill live">' + T("Steal", "Stelen") + "</span> " : "") + "<b>" + esc(cross(g, sel)) + "</b>" + (mode === "steal" ? '<small>' + T("Name someone less known than ", "Noem iemand die minder bekend is dan ") + esc(R.gp.data.byId.get(M.board[sel].id).name) + "</small>" : "") + "</p>" +
          nameBox(T("Type a player", "Typ een speler"))) +
        (cpuGo ? "" : '<button class="hs-btn quiet" id="pass" type="button">' + T("Pass the turn", "Beurt overslaan") + "</button>") + "</div>";
      stopper();
      if(cpuGo) return cpuTurn();
      el.querySelectorAll(".gr-sq").forEach(b => b.onclick = () => {
        const c = +b.dataset.c, s = M.board[c];
        if(s && (s.who === t || s.rare || !canSteal)){ if(s.who !== t) { msg = s.rare ? T("That one is locked: a rare name can’t be stolen.", "Die zit op slot: een zeldzame naam kun je niet stelen.") : T("Your steal is used.", "Je hebt al gestolen."); turn(); } return; }
        sel = sel === c ? null : c; mode = s ? "steal" : "claim"; msg = ""; R.sfx.tick(); turn();
        if(sel != null){ const q = el.querySelector("#gq"); if(q) q.focus({ preventScroll: true }); }
      });
      el.querySelector("#pass").onclick = () => { pass(M); sel = null; msg = ""; R.sfx.tick(); turn(); };
      wireBox(id => {
        if(!id) return turn();
        const r = mode === "steal" ? steal(M, sel, id) : claim(M, sel, id);
        if(r.keep){ msg = why(r, id) || (r.why === "locked" ? T("That one is locked.", "Die zit op slot.") : ""); return turn(); }
        if(r.ok){ R.sfx.good(); R.fx.buzz(10); } else { R.sfx.bad(); R.fx.buzz(20); }
        sel = null; mode = "claim"; msg = "";
        turn();
      });
    }
    /* what just happened, in a line */
    function lastLine(){
      const l = M.last; if(!l) return "";
      const p = l.id && R.gp.data.byId.get(l.id), n = p ? "<b>" + esc(p.name) + "</b>" : "", w = pfirst(l.who), where = l.cell != null ? esc(cross(M.g, l.cell)) : "";
      const s = l.pass ? w + T(" passed.", " paste.") : l.steal ? (l.ok ? w + T(" stole ", " stal ") + where + T(" with ", " met ") + n + "." : w + T("’s steal failed: ", " stal niet: ") + n + (judge(M.g, l.cell, l.id) === "ok" ? T(" is better known.", " is bekender.") : T(" doesn’t fit.", " past niet.")))
        : l.ok ? w + ": " + n + (l.rare ? T(", a rare one: locked.", ", een zeldzame: op slot.") : ".") : w + ": " + n + T(" doesn’t fit ", " past niet bij ") + where + ".";
      return '<p class="gr-last p' + l.who + '">' + s + "</p>";
    }
    /* the computer: a beat to think, the square lit, then the name */
    function cpuTurn(){
      const mv = cpuMove(M);
      if(!mv){ cpuT = later(() => { pass(M); turn(); }, CPU_MS); return; }
      cpuT = later(() => {
        sel = mv.cell; const b = el.querySelector('.gr-sq[data-c="' + mv.cell + '"]'); if(b) b.classList.add("sel", "cpu");
        R.sfx.tick();
        cpuT = later(() => {
          const r = mv.kind === "steal" ? steal(M, mv.cell, mv.id) : claim(M, mv.cell, mv.id);
          if(r.keep) pass(M);
          if(r.ok) R.sfx.pock(0.9); else R.sfx.bad();
          sel = null; turn();
        }, CPU_MS);
      }, CPU_MS);
    }
    function end(){
      if(M.ended) return;
      M.ended = true;
      /* the save goes in the same moment BALL hears it: a reload after this can't log it again */
      R.live.drop("grid");
      const w = M.done, draw = w === "draw", id = M.id || "grid-" + Date.now().toString(36), lv = CPU[M.cpu].lv;
      const xpOf = i => R.ball.XP.gridVs(squares(M, i), draw ? null : w === i, M.vs === "cpu" ? lv : -1);
      /* both friends' XP on the phone; BALL hears the phone's first player (app/ball.js) */
      const sides = M.vs === "cpu" ? [0] : [0, 1];
      sides.forEach(i => R.ball.log("grid", { score: squares(M, i), max: 9, won: !draw && w === i, result: draw ? "D" : w === i ? "W" : "L", vs: true, mode: M.vs === "cpu" ? "cpu" : "friends",
        level: M.vs === "cpu" ? R.ball.LEVEL[lv] : null, xp: xpOf(i), id, detail: { vs: pname(1 - i), grid: M.gid, squares: squares(M, i) },
        label: ("Tennis grid · " + (draw ? "Drawn" : w === i ? "Won" : "Lost") + " v " + pname(1 - i)).slice(0, 80) }, who[i]));
      R.ball.event("game_finish", { game: "grid", mode: M.vs === "cpu" ? "cpu" : "friends", won: w === 0, draw, moves: M.moves, level: M.vs === "cpu" ? R.ball.LEVEL[lv] : null });
      const g = M.g;
      el.innerHTML = bar(T("Full time", "Afgelopen")) + '<div class="g-body end gr">' + head() +
        '<h1 class="verdict">' + (draw ? T("All square", "Gelijkspel") : esc(pname(w)) + T(" wins", " wint")) + "</h1>" +
        '<p class="hs-meta m-say">' + (draw ? T("No line of three on this grid.", "Geen rij van drie op dit raster.") : T("Three in a row.", "Drie op een rij.")) + "</p>" +
        boardHtml(g, c => sqHtml(g, c, M.board[c], (M.line && M.line.includes(c) ? " line" : "") + " shown")) +
        '<p class="hs-meta gr-tap">' + T("Tap a square for its answers.", "Tik een vakje voor de antwoorden.") + "</p>" +
        '<div class="end-go"><button class="go hs-btn" id="again">' + T("Rematch, a new grid", "Revanche, een nieuw raster") + '</button><a class="go ghost hs-btn dark" href="#grid">' + T("Setup", "Instellen") + "</a></div></div>";
      el.querySelectorAll(".gr-sq").forEach(b => b.onclick = () => { const c = +b.dataset.c; showAnswers(g, c, M.board[c] && M.board[c].id); });
      el.querySelector("#again").onclick = () => { R.sfx.pock(0.8); start(M.vs); };
      if(!draw && (M.vs === "friend" || w === 0)){ R.sfx.applause(1.1); later(() => R.fx.party(), 300); } else if(!draw) R.sfx.aww();
      R.fx.stagger(el.querySelector(".g-body"), ".verdict, .m-say, .gr-board, .gr-tap, .end-go", 0);
    }
    return () => { alive = false; clearTimeout(cpuT); };
  };

  R.howGrid = () => [[T("A square", "Een vakje"), T("Each square is where a row meets a column: name a player who fits both. Type a name and pick from the list; one name only once a grid.", "Elk vakje is waar een rij en een kolom elkaar raken: noem een speler die bij allebei past. Typ een naam en kies uit de lijst; elke naam één keer per raster.")],
    [T("What counts", "Wat telt"), T("Nation is the one they last played for. Majors are singles titles at the four biggest tournaments. Top 10 and No. 1 are career-highs in singles. Only players we checked against their own pages count; another name costs nothing.", "Land is het land waarvoor ze het laatst speelden. Majors zijn enkelspeltitels op de vier grootste toernooien. Top 10 en nummer 1 gaan over de hoogste ranking in het enkelspel. Alleen spelers die we op hun eigen pagina hebben nagelezen tellen; een andere naam kost niets.")],
    [T("Grid of the day", "Raster van de dag"), T("The same grid for everyone, nine guesses for nine squares. A miss spends a guess. A rare name (from the lesser-known half of a square’s answers) shows yellow.", "Hetzelfde raster voor iedereen, negen pogingen voor negen vakjes. Een misser kost een poging. Een zeldzame naam (uit de minder bekende helft van de antwoorden) wordt geel.")],
    [T("A match", "Een partij"), T("Against the computer or a friend: take squares in turn, three in a row wins. A wrong name loses the turn. A full board without a line is a draw.", "Tegen de computer of een vriend: om de beurt een vakje, drie op een rij wint. Een foute naam kost je de beurt. Een vol raster zonder rij is gelijkspel.")],
    [T("Rare and the steal", "Zeldzaam en stelen"), T("A rare name locks its square. Once a match you may steal one of the other side’s open squares with a right name that is less known than theirs. A failed steal costs the turn.", "Een zeldzame naam zet het vakje op slot. Eén keer per partij mag je een open vakje van de ander stelen met een goede naam die minder bekend is dan die van hen. Mislukt het stelen, dan ben je je beurt kwijt.")]];
})(window.RACKET);

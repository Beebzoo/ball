/* Top 10s and One name each (round 6), on BALL's Lists. 40 lists of tennis records (app/data/lists.json, built by
   _tools/lists-build.js from four checkers' files; every list read against its sources on the web on 6 Dec 2026, the
   log in _data/lists-check.md): the most majors, weeks at No. 1, every No. 1, the four big ones, the youngest and
   oldest champions, the best Dutch and Belgian rankings, the longest matches…

   Alone (#lists, a list, Play): name as many as you can. Each empty place shows its number ("24 titles") as a clue.
   A top 10 has three balls: a name that isn't on it costs one, a name just outside (#11 on) costs nothing and says
   how close it was. A list of all of them ("every No. 1") has a clock instead (60 s + 10 s a name, 2 to 7 minutes),
   and a miss costs nothing. Medals: gold for the whole list, silver for 80%, bronze for half.
   With friends (One name each): two to six on one phone, a list, a name each in turn with 25 seconds; a name that
   isn't on it, a pass or the clock and you're out. The last one in wins; if the list runs out first, the most names.

   A typed name is matched on the full name, other spellings, and a surname nobody else on the list has; one typo is
   forgiven in a key of 7 letters or more, two in 12 or more, accents folded ("swiatek").
   Saved: each list's best per player under racket.lists ({ "0": { best: { id: { f, n, m } }, golds, t } }, sync).
   One name each in play (round 7) under racket.live's "each" (app/store.js R.live, a day, phone only), after every
   name and when a turn's clock starts: a reload or the arrow and the shelf and its setup (and the home) offer "Carry
   on"; a turn whose clock was running comes back with the time it has left (it ran on; none left is out on time).
   BALL: id "lists" (R.ball.XP.lists alone, R.ball.XP.listsEach with friends: vs, won). */
(function(R){
  const T = R.T, KEY = "racket.lists", BALLS = 3, TURN = 25;
  let D = null, loading = null;
  function load(){
    if(D) return Promise.resolve(D);
    return loading = loading || fetch("app/data/lists.json", { cache: "no-cache" }).then(r => { if(!r.ok) throw new Error("lists"); return r.json(); }).then(j => {
      D = { lists: j.lists, byId: new Map(j.lists.map(l => [l.id, l])), groups: j.groups, asof: j.asof };
      return D;
    }).catch(e => { loading = null; throw e; });
  }
  const fold = s => R.gp.fold(s);
  /* the edit distance with a swap (BALL's listsDL), stopping early past max */
  function dl(a, b, max){
    if(Math.abs(a.length - b.length) > max) return max + 1;
    const d = []; for(let i = 0; i <= a.length; i++) d[i] = [i]; for(let j = 0; j <= b.length; j++) d[0][j] = j;
    for(let i = 1; i <= a.length; i++){ let lo = Infinity;
      for(let j = 1; j <= b.length; j++){ const c = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
        if(i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        lo = Math.min(lo, d[i][j]); }
      if(lo > max) return max + 1; }
    return d[a.length][b.length];
  }
  const typo = k => k.length >= 12 ? 2 : k.length >= 7 ? 1 : 0;
  const close = (t, keys) => keys.some(k => { const n = typo(k); return n && dl(t, k, n) <= n; });
  /* what a typed name is: { hit (a member), dup (already found), near (just outside), ambig (a surname two share) } */
  function match(list, typed, found){
    const t = fold(typed), out = { hit: null, dup: false, near: null, ambig: null };
    if(t.length < 2) return out;
    found = found || [];
    const exact = list.m.filter(m => m.k.includes(t));
    let m = exact.length === 1 ? exact[0] : null;
    /* "williams" with Serena and Venus on the list: the one not found yet, or which one */
    const two = exact.length > 1 ? exact : !exact.length ? list.m.filter(x => fold(x.n).split(" ").pop() === t) : [];
    if(two.length > 1){
      const open = two.filter(x => !found.includes(x.n));
      if(open.length === 1){ out.hit = open[0]; return out; }
      if(open.length > 1){ out.ambig = t; return out; }
      out.dup = true; return out;
    }
    if(!m && !exact.length){ const c = list.m.filter(x => close(t, x.k)); if(c.length === 1) m = c[0]; }
    if(m){ if(found.includes(m.n)) out.dup = true; else out.hit = m; return out; }
    out.near = (list.more || []).find(x => x.k.includes(t) || close(t, x.k)) || null;
    return out;
  }
  const medal = (f, n) => n && f >= n ? "gold" : f >= Math.ceil(n * .8) ? "silver" : f >= Math.ceil(n / 2) ? "bronze" : null;
  const clock = n => Math.max(120, Math.min(420, 60 + 10 * n));
  const RANK = { gold: 3, silver: 2, bronze: 1 };

  /* ---------- a list alone (no DOM: _tests/round6-test.js) ---------- */
  function create(list, now){
    const timed = list.kind === "all";
    return { id: list.id, list, found: [], balls: timed ? null : BALLS, misses: [], timed, endAt: timed ? (now || Date.now()) + clock(list.m.length) * 1000 : 0, done: false, how: null, res: null, msg: null };
  }
  /* typed: as you type (a hit only) or pressed (Enter): a miss then costs a ball on a top 10 */
  function attempt(g, typed, pressed){
    if(g.done) return { kind: "done" };
    const r = match(g.list, typed, g.found);
    if(r.hit){ g.found.push(r.hit.n); if(g.found.length >= g.list.m.length) finish(g, "all"); return { kind: "hit", m: r.hit }; }
    if(!pressed) return { kind: "typing" };
    if(r.dup) return { kind: "dup" };
    if(r.ambig) return { kind: "ambig", t: r.ambig };
    if(r.near) return { kind: "near", near: r.near };
    if(fold(typed).length < 2) return { kind: "short" };
    if(g.timed){ g.misses.push(String(typed).trim()); return { kind: "miss" }; }
    g.balls--; g.misses.push(String(typed).trim());
    if(g.balls <= 0) finish(g, "balls");
    return { kind: "ball" };
  }
  const left = (g, now) => g.timed ? Math.max(0, Math.ceil((g.endAt - (now || Date.now())) / 1000)) : 0;
  const readAll = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch(e){ return {}; } };
  const mine = (all, p) => { const v = all[p] || {}; return { best: v.best && typeof v.best === "object" ? v.best : {}, golds: v.golds | 0, t: v.t || 0 }; };
  const best = (id, p) => mine(readAll(), p == null ? R.store.me : p).best[id] || null;
  /* the end: all found, three balls, the clock, or given up. The best per list stays (more names, or a better medal) */
  function finish(g, how, p){
    if(g.done) return g.res;
    if(p == null) p = R.store.me;
    g.done = true; g.how = how;
    const f = g.found.length, n = g.list.m.length, md = how === "giveup" && !f ? null : medal(f, n);
    const all = readAll(), v = mine(all, p), b = v.best[g.id];
    const better = !b || f > b.f || (RANK[md] || 0) > (RANK[b.m] || 0);
    if(better) v.best[g.id] = { f: Math.max(f, b ? b.f : 0), n, m: b && (RANK[b.m] || 0) > (RANK[md] || 0) ? b.m : md };
    if(md === "gold" && !(b && b.m === "gold")) v.golds++;
    v.t = Date.now(); all[p] = v;
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e){}
    g.res = { f, n, medal: md, prev: b || null, xp: R.ball.XP.lists(f, md) };
    R.ball.log("lists", { score: f, max: n, mode: g.list.kind, xp: g.res.xp, id: "lists-" + g.id + "-" + Date.now().toString(36), detail: { list: g.id, medal: md, how },
      label: (R.L(g.list.t) + " · " + f + " of " + n + (md ? " · " + md[0].toUpperCase() + md.slice(1) : "")).slice(0, 80) }, p);
    R.ball.event("game_finish", { game: "lists", mode: "solo", list: g.id, found: f, of: n, medal: md, how });
    return g.res;
  }

  /* ---------- One name each (no DOM) ---------- */
  function each(list, players){
    return { id: list.id, list, players: players.slice(), out: players.map(() => false), got: players.map(() => 0), turn: 0, found: [], by: {}, done: false, win: null, last: null };
  }
  const alive = e => e.players.map((p, i) => i).filter(i => !e.out[i]);
  function nextTurn(e){
    const a = alive(e);
    if(a.length <= 1){ e.done = true; e.win = a.length ? a[0] : null; return; }
    if(e.found.length >= e.list.m.length){
      e.done = true; const top = Math.max(...a.map(i => e.got[i])), w = a.filter(i => e.got[i] === top);
      e.win = w.length === 1 ? w[0] : null; return;
    }
    let k = e.turn; do { k = (k + 1) % e.players.length; } while(e.out[k]);
    e.turn = k;
  }
  /* a name for whoever's turn it is: a hit, or a miss (out); dup, ambig and near only ask for another */
  function eachTry(e, typed){
    if(e.done) return { kind: "done" };
    const r = match(e.list, typed, e.found), who = e.turn;
    if(r.hit){ e.found.push(r.hit.n); e.by[r.hit.n] = who; e.got[who]++; e.last = { who, ok: true, n: r.hit.n }; nextTurn(e); return { kind: "hit", m: r.hit }; }
    if(r.dup) return { kind: "dup" };
    if(r.ambig) return { kind: "ambig", t: r.ambig };
    if(r.near) return { kind: "near", near: r.near };
    if(fold(typed).length < 2) return { kind: "short" };
    return eachOut(e, "wrong", String(typed).trim());
  }
  function eachOut(e, why, typed){
    if(e.done) return { kind: "done" };
    const who = e.turn; e.out[who] = true; e.last = { who, ok: false, why, n: typed || null };
    nextTurn(e);
    return { kind: "out", why };
  }

  R.listsR = { KEY, BALLS, TURN, load, match, medal, clock, create, attempt, left, finish, best, readAll, each, eachTry, eachOut, alive, dl, get data(){ return D; } };

  /* ---------- the screens ---------- */
  const esc = s => R.esc(s);
  /* one and many, English and Dutch */
  const UNIT = { titles: ["title", "titles", "titel", "titels"], finals: ["final", "finals", "finale", "finales"], weeks: ["week", "weeks", "week", "weken"],
    times: ["time", "times", "keer", "keer"], wins: ["win", "wins", "zege", "zeges"] };
  /* a value as the list counts it: "24 titles", "#3", "1973", "17 y 110 d", "11h 05m" */
  function val(list, m){
    const u = list.u;
    if(u.startsWith("n:")){ const w = UNIT[u.slice(2)] || ["", "", "", ""], one = m.v === 1; return m.v + " " + T(one ? w[0] : w[1], one ? w[2] : w[3]); }
    if(u === "rank") return "#" + m.v;
    if(u === "time") return String(m.v).replace(/^(\d+)h (\d+)m$/, T("$1h $2m", "$1 u $2 min"));
    if(u === "age") return m.x ? m.x.replace(/(\d+)y (\d+)d/, T("$1 y $2 d", "$1 j $2 d")) : m.v + T(" years", " jaar");
    return String(m.v);
  }
  const medalName = md => md === "gold" ? T("Gold", "Goud") : md === "silver" ? T("Silver", "Zilver") : md === "bronze" ? T("Bronze", "Brons") : "";
  const medalI = md => md ? '<i class="ls-medal ' + md + '" aria-label="' + medalName(md) + '"></i>' : "";

  R.lists = function(el){
    let alive2 = true, G = null, E = null, timer = null, typed = "", say = "", pickP = null;
    const me = R.store.me, nm = i => R.store.players[i] || "?", later = (f, ms) => setTimeout(() => { if(alive2) f(); }, ms);
    const stop = () => { clearInterval(timer); timer = null; };
    const bar = (ctx, back) => R.glow() + '<div class="g-top hs-gbar"><a class="back hs-back" href="' + (back || "#play") + '" aria-label="Menu" id="back">' + R.chev + '</a><b class="hs-gtitle">' + T("Top 10s", "Top 10’s") + (ctx ? '<small class="hs-gctx">' + ctx + "</small>" : "") + "</b><span></span></div>";
    const sub = location.hash.slice(1).split("-")[1] || "";
    el.innerHTML = bar(T("Loading", "Laden")) + '<div class="g-body">' + R.skel("list", T("Fetching the lists…", "De lijsten ophalen…")) + "</div>";
    load().then(() => { if(!alive2) return; sub === "each" ? eachSetup(null) : shelf(); }).catch(() => { if(alive2) el.querySelector(".g-body").innerHTML = '<p class="empty hs-card quiet">' + T("The lists won’t load. Try again in a moment.", "De lijsten laden niet. Probeer het zo nog eens.") + "</p>"; });

    /* the shelf: the friends' card first, then the lists by group with your best on each */
    function shelf(){
      stop(); G = null; E = null;
      const n = D.lists.length, done = D.lists.filter(l => best(l.id)).length, golds = D.lists.filter(l => (best(l.id) || {}).m === "gold").length, sv = saved();
      el.innerHTML = bar(n + T(" lists", " lijsten")) + '<div class="g-body ls-shelf">' +
        '<div class="m-head hs-photo">' + R.photo("quiz-head", "a-ball") + '<h1 class="g-h">' + T("Top 10s", "Top 10’s") + "</h1><p>" + T("Name everyone on a list: the most majors, every No. 1, the best Dutch and Belgians. Each list checked on ", "Noem iedereen op een lijst: de meeste majors, alle nummers 1, de beste Nederlanders en Belgen. Elke lijst nagelezen op ") + esc(D.asof) + ".</p></div>" +
        (sv ? waiting(sv) : "") +
        (done ? '<p class="hs-meta ls-tally">' + done + T(" of ", " van ") + n + T(" played", " gespeeld") + (golds ? " · " + golds + T(" gold", " goud") : "") + "</p>" : "") +
        '<a class="gr-day hs-card ls-each-card" href="#lists-each"><span class="ls-ico" aria-hidden="true">1·2·3</span><span><small>' + T("With friends", "Met vrienden") + "</small><b>" + T("One name each", "Om de beurt een naam") + "</b><em>" + T("2 to 6 on one phone. A miss and you’re out.", "2 tot 6 op één telefoon. Een misser en je ligt eruit.") + '</em></span><i class="gp-go">›</i></a>' +
        D.groups.map(([gid, en, nl]) => '<h2 class="sub-h">' + T(en, nl) + '</h2><div class="hs-rows ls-rows">' + D.lists.filter(l => l.g === gid).map(l => { const b = best(l.id);
          return '<button class="hs-row" type="button" data-id="' + l.id + '"><span>' + esc(R.L(l.t)) + "<small>" + (l.kind === "all" ? T("All ", "Alle ") + l.m.length + T(", against the clock", ", tegen de klok") : l.m.length + T(" names, three balls", " namen, drie ballen")) + "</small></span>" +
            (b ? '<em class="ls-best">' + medalI(b.m) + b.f + "/" + b.n + "</em>" : "") + "</button>"; }).join("") + "</div>").join("") +
        '<div class="hs-rows m-how"><button class="hs-row" id="how" type="button"><span>' + T("How to play", "Zo speel je") + "<small>" + T("Balls, the clock, medals and One name each", "Ballen, de klok, medailles en om de beurt een naam") + "</small></span></button></div></div>";
      el.querySelectorAll(".ls-rows .hs-row").forEach(b => b.onclick = () => { R.sfx.tick(); intro(D.byId.get(b.dataset.id)); });
      el.querySelector("#how").onclick = howSheet;
      if(sv) el.querySelector("#carry").onclick = () => { R.sfx.unlock(); resume(sv); };
      R.fx.stagger(el.querySelector(".g-body"), ".m-head, .m-live, .ls-tally, .ls-each-card, .sub-h, .ls-rows, .m-how", 0);
    }
    const howSheet = () => R.sheet("<h2>" + T("Top 10s", "Top 10’s") + '</h2><div class="how">' + R.howLists().map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>", "howsheet");
    /* a list's card: what it is, your best, alone or with friends */
    function intro(list){
      stop();
      const b = best(list.id);
      el.innerHTML = bar(R.L(list.t).length > 34 ? T("A list", "Een lijst") : esc(R.L(list.t)), "#lists") + '<div class="g-body ls">' +
        '<div class="ls-card hs-card"><small>' + esc(R.L(D.groups.find(x => x[0] === list.g).slice(1))) + "</small><h1>" + esc(R.L(list.t)) + "</h1><p>" + esc(R.L(list.s)) + "</p>" +
        '<p class="ls-rule">' + (list.kind === "all" ? T("All ", "Alle ") + list.m.length + " · " + Math.round(clock(list.m.length) / 60 * 2) / 2 + T(" minutes on the clock, a miss costs nothing.", " minuten op de klok, een misser kost niets.") : list.m.length + T(" names · three balls: a name not on it costs one, just outside costs nothing.", " namen · drie ballen: een naam die er niet op staat kost er één, net erbuiten kost niets.")) + "</p>" +
        (b ? '<p class="ls-rule">' + T("Your best: ", "Je beste: ") + medalI(b.m) + "<b>" + b.f + "/" + b.n + "</b></p>" : "") + "</div>" +
        '<button class="go hs-btn" id="solo">' + T("Play", "Spelen") + '</button><button class="go hs-btn dark" id="each">' + T("One name each, with friends", "Om de beurt een naam, met vrienden") + "</button>" +
        '<p class="note">' + T("Checked on ", "Nagelezen op ") + esc(D.asof) + (list.recheck ? T(". It can still change: next check ", ". Kan nog veranderen: volgende controle ") + '<span class="nw">' + esc(list.recheck) + "</span>" : "") + ".</p></div>";
      el.querySelector("#solo").onclick = () => { R.sfx.unlock(); play(list); };
      el.querySelector("#each").onclick = () => { R.sfx.tick(); eachSetup(list); };
      R.fx.stagger(el.querySelector(".g-body"), ".ls-card, #solo, #each, .note", 0);
    }
    /* the places: found ones with the name, the rest with their number as a clue */
    const slots = (list, found, by) => '<ol class="ls-slots' + (list.kind === "all" && list.m.length > 12 ? " dense" : "") + '">' + list.m.map(m => { const f = found.includes(m.n);
      return '<li class="' + (f ? "got" + (by && by[m.n] != null ? " p" + (by[m.n] % 3) : "") : "") + '"><span class="ls-r">' + (list.kind === "all" ? "" : m.r) + "</span><b>" + (f ? esc(m.n) : "") + "</b><em>" + esc(val(list, m)) + "</em></li>"; }).join("") + "</ol>";
    const box = ph => '<p class="gp-msg ls-say" id="say" role="status">' + say + '</p><form class="gp-acts" id="lf"><input id="lq" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="' + ph + '" aria-label="' + T("Player name", "Naam van de speler") + '"><button class="go hs-btn">' + T("Name", "Noem") + "</button></form>";
    const sayNear = r => T("Just outside: #", "Net erbuiten: #") + r.near.r + ", " + esc(val(G ? G.list : E.list, r.near)) + ".";

    /* ---------- alone ---------- */
    function play(list){
      G = create(list); say = ""; typed = "";
      R.ball.event("game_start", { game: "lists", mode: "solo", list: list.id });
      draw();
      if(G.timed){ timer = setInterval(() => { const s = el.querySelector("#clk"); if(!G || G.done) return stop(); const l = left(G); if(s){ s.textContent = Math.floor(l / 60) + ":" + String(l % 60).padStart(2, "0"); s.classList.toggle("low", l <= 15); } if(l <= 0){ stop(); finish(G, "clock"); end(); } }, 250); }
    }
    function draw(){
      const list = G.list, l = left(G);
      el.innerHTML = bar(G.found.length + T(" of ", " van ") + list.m.length, "#lists") + '<div class="g-body ls">' +
        '<div class="ls-top"><p class="ls-t">' + esc(R.L(list.t)) + "</p>" + (G.timed ? '<b class="ls-clock" id="clk">' + Math.floor(l / 60) + ":" + String(l % 60).padStart(2, "0") + "</b>" :
          '<span class="ls-balls" aria-label="' + G.balls + T(" balls left", " ballen over") + '">' + Array.from({ length: BALLS }, (_, i) => '<i class="ballico' + (i < G.balls ? "" : " gone") + '"></i>').join("") + "</span>") + "</div>" +
        box(T("Type a name", "Typ een naam")) + slots(list, G.found) +
        '<button class="hs-btn quiet" id="give" type="button">' + T("I’m done: show the list", "Ik stop: laat de lijst zien") + "</button></div>";
      const inp = el.querySelector("#lq");
      inp.value = typed;
      inp.oninput = () => { typed = inp.value; const r = attempt(G, typed, false); if(r.kind === "hit") hit(r); };
      el.querySelector("#lf").onsubmit = e => { e.preventDefault(); const r = attempt(G, typed, true);
        if(r.kind === "hit") return hit(r);
        say = r.kind === "dup" ? T("Already on the board.", "Staat er al.") : r.kind === "ambig" ? T("Which one? Add the first name.", "Welke? Typ de voornaam erbij.") : r.kind === "near" ? sayNear(r) + T(" No ball lost.", " Geen bal kwijt.") :
          r.kind === "ball" ? T("Not on this list. A ball gone.", "Staat niet op deze lijst. Een bal kwijt.") : r.kind === "miss" ? T("Not on this list.", "Staat niet op deze lijst.") : say;
        if(r.kind === "ball" || r.kind === "miss"){ R.sfx.bad(); R.fx.buzz(20); }
        typed = ""; if(G.done) return end(); draw(); const q = el.querySelector("#lq"); if(q) q.focus({ preventScroll: true }); };
      el.querySelector("#give").onclick = () => { finish(G, "giveup"); end(); };
      inp.focus({ preventScroll: true });
    }
    function hit(r){
      R.sfx.good(); R.fx.buzz(10); say = esc(r.m.n) + " · " + esc(val(G.list, r.m)); typed = "";
      if(G.done) return later(end, 400);
      draw();
    }
    function end(){
      stop();
      const g = G, list = g.list, res = g.res;
      el.innerHTML = bar(T("Full list", "De hele lijst"), "#lists") + '<div class="g-body end ls">' +
        '<div class="dq-res ' + (res.medal ? "ok" : "no") + '"><b>' + medalI(res.medal) + res.f + T(" of ", " van ") + res.n + "</b><span>" + (res.medal ? medalName(res.medal) + (res.medal === "gold" ? T(": the whole list!", ": de hele lijst!") : ".") : g.how === "balls" ? T("Three balls gone.", "Drie ballen kwijt.") : g.how === "clock" ? T("Time’s up.", "De tijd is om.") : T("Next time.", "Volgende keer.")) +
          (res.prev && res.f > res.prev.f ? " " + T("A new best.", "Een nieuw record.") : "") + "</span></div>" +
        '<p class="ls-t">' + esc(R.L(list.t)) + "</p>" + slotsAll(list, g.found) +
        (list.more && list.more.length ? '<p class="hs-meta ls-more"><b>' + T("Just outside: ", "Net erbuiten: ") + "</b>" + list.more.map(m => esc(m.n) + " (" + esc(val(list, m)) + ")").join(", ") + "</p>" : "") +
        '<p class="note">' + T("Checked on ", "Nagelezen op ") + esc(D.asof) + (list.recheck ? T("; next check ", "; volgende controle ") + '<span class="nw">' + esc(list.recheck) + "</span>" : "") + ".</p>" +
        '<div class="end-go">' + R.share.button(true) + '<button class="go hs-btn dark" id="again">' + T("Another list", "Nog een lijst") + '</button><button class="hs-btn quiet" id="each">' + T("This list with friends", "Deze lijst met vrienden") + "</button></div></div>";
      R.share.wire(el.querySelector(".share-btn"), () => R.share.lists(list, res));
      el.querySelector("#again").onclick = () => { R.sfx.tick(); shelf(); };
      el.querySelector("#each").onclick = () => { R.sfx.tick(); eachSetup(list); };
      if(res.medal){ R.sfx.applause(res.medal === "gold" ? 1.2 : 0.8); if(res.medal === "gold") later(() => R.fx.party(), 250); } else R.sfx.aww();
      R.fx.stagger(el.querySelector(".g-body"), ".dq-res, .ls-t, .ls-slots, .ls-more, .note, .end-go", 0);
    }
    /* the whole list at the end: found bright, the rest dimmed but named */
    const slotsAll = (list, found, by) => '<ol class="ls-slots all">' + list.m.map(m => { const f = found.includes(m.n);
      return '<li class="' + (f ? "got" + (by && by[m.n] != null ? " p" + (by[m.n] % 3) : "") : "miss") + '"><span class="ls-r">' + (list.kind === "all" ? "" : m.r) + "</span><b>" + esc(m.n) + (m.w ? "<small>" + esc(R.L(m.w)) + "</small>" : m.e ? "<small>" + esc(m.e) + "</small>" : "") + "</b><em>" + esc(val(list, m)) + "</em></li>"; }).join("") + "</ol>";

    /* ---------- One name each ---------- */
    /* ---------- One name each left part-way (round 7) ---------- */
    const KEEP_E = ["gid", "id", "players", "out", "got", "turn", "found", "by", "done", "win", "last"];
    function saved(){
      const v = R.live.get("each"), L = v && D.byId.get(v.id);
      return L && v.gid && R.live.players(v.players) && Array.isArray(v.out) && v.out.length === v.players.length && Array.isArray(v.found) ? v : null;
    }
    const save = due => { const v = { due: due || null }; KEEP_E.forEach(k => v[k] = E[k]); R.live.put("each", v); };
    const waiting = v => R.live.card(esc(R.L(D.byId.get(v.id).t)) + " · " + v.players.map(i => esc(nm(i))).join(", ") + " · " + v.found.length + T(" of ", " van ") + D.byId.get(v.id).m.length);
    function resume(v){
      E = Object.assign(each(D.byId.get(v.id), v.players), {}); KEEP_E.forEach(k => { if(k in v) E[k] = v[k]; });
      say = "";
      /* a game on again: a level-up card waits for its end, as after game_start (no second start for BALL) */
      if(R.prog && R.prog.hold) R.prog.hold(true);
      if(E.done) return eachEnd();
      /* the clock was running: the rest of the turn, or out on time */
      if(v.due){ if(Date.now() < v.due - 500) return turnUp(v.due); eachOut(E, "time"); }
      cover();
    }
    function eachSetup(list){
      stop(); E = null;
      const P = R.store.players, sv = saved();
      if(!pickP) pickP = P.map((p, i) => i).slice(0, 6);
      pickP = pickP.filter(i => i < P.length);
      el.innerHTML = bar(T("One name each", "Om de beurt een naam"), "#lists") + '<div class="g-body ls">' +
        '<div class="ls-card hs-card"><small>' + T("With friends, one phone", "Met vrienden, één telefoon") + "</small><h1>" + (list ? esc(R.L(list.t)) : T("A random list", "Een willekeurige lijst")) + "</h1><p>" +
          T("A name each, in turn, with 25 seconds. Not on the list, a pass or the clock, and you’re out. The last one in wins.", "Om de beurt een naam, met 25 seconden. Staat hij er niet op, pas je of is de tijd om, dan lig je eruit. Wie overblijft wint.") + "</p></div>" +
        (sv ? waiting(sv) : "") +
        '<h2 class="sub-h">' + T("Who’s playing? (2 to 6)", "Wie spelen er? (2 tot 6)") + '</h2><div class="players fr ls-who">' + P.map((p, i) => '<button data-i="' + i + '"' + (pickP.includes(i) ? ' class="on"' : "") + ">" + R.av(i) + "<b>" + esc(p) + "</b><span>" + (pickP.includes(i) ? T("in", "doet mee") : T("out", "niet")) + "</span></button>").join("") + "</div>" +
        (P.length < R.store.MAX ? '<div id="addp"></div>' : "") +
        '<div class="hs-sticky"><button class="go hs-btn" id="go">' + T("Start", "Beginnen") + "</button></div></div>";
      el.querySelectorAll(".ls-who button").forEach(b => b.onclick = () => { const i = +b.dataset.i; pickP = pickP.includes(i) ? pickP.filter(x => x !== i) : pickP.concat(i).sort((a, c) => a - c).slice(0, 6); R.sfx.tick(); eachSetup(list); });
      const add = el.querySelector("#addp");
      if(add) R.addForm(add, T("Add a friend", "Voeg een vriend toe"), i => { pickP = pickP.concat(i).slice(0, 6); eachSetup(list); });
      const go = el.querySelector("#go");
      go.disabled = pickP.length < 2;
      if(sv) el.querySelector("#carry").onclick = () => { R.sfx.unlock(); resume(sv); };
      go.onclick = () => {
        R.sfx.unlock();
        const pool = D.lists.filter(l => l.m.length >= 8);
        const L = list || pool[Math.floor(Math.random() * pool.length)];
        E = each(L, pickP); say = ""; E.gid = "lists-each-" + Date.now().toString(36);
        R.ball.event("game_start", { game: "lists", mode: "friends", list: L.id, n: pickP.length });
        cover();
      };
    }
    const pl = i => esc(nm(E.players[i]));
    function standing(){
      return '<div class="ls-ppl">' + E.players.map((p, i) => '<span class="hs-pill' + (E.out[i] ? " out" : i === E.turn && !E.done ? " white" : "") + '">' + R.av(p) + esc(nm(p)) + " <em>" + E.got[i] + "</em></span>").join("") + "</div>";
    }
    function lastSay(){
      const l = E.last; if(!l) return "";
      return '<p class="gr-last p' + (E.players[l.who] % 3) + '">' + (l.ok ? pl(l.who) + ": <b>" + esc(l.n) + "</b>." : pl(l.who) + (l.why === "time" ? T(" ran out of time: out.", ": tijd om, eruit.") : l.why === "pass" ? T(" passed: out.", " paste: eruit.") : T(": “", ": “") + esc(l.n || "") + T("” isn’t on it. Out.", "” staat er niet op. Eruit."))) + "</p>";
    }
    function cover(){
      stop();
      if(E.done) return eachEnd();
      save(null);
      el.innerHTML = bar(E.found.length + T(" of ", " van ") + E.list.m.length, "#lists") + '<div class="g-body ls">' + '<p class="ls-t">' + esc(R.L(E.list.t)) + "</p>" + standing() + lastSay() +
        '<div class="dd-pass hs-card"><p class="pass">' + T("Phone to ", "Telefoon naar ") + "<b>" + pl(E.turn) + "</b></p><p class=\"hint\">" + T("25 seconds for a name on the list. The clock starts when you tap.", "25 seconden voor een naam op de lijst. De klok loopt als je tikt.") + "</p>" +
        '<button class="go hs-btn" id="ready">' + R.av(E.players[E.turn]) + T("I’m ready", "Ik ben er klaar voor") + "</button></div>" + slots(E.list, E.found, E.by) + "</div>";
      el.querySelector("#ready").onclick = () => { R.sfx.tick(); turnUp(); };
    }
    /* endAt: a turn carried on after a reload ends when it would have */
    function turnUp(endAt){
      const end0 = endAt || Date.now() + TURN * 1000, secs0 = Math.max(1, Math.ceil((end0 - Date.now()) / 1000));
      say = "";
      save(end0);
      const paint = () => {
        el.innerHTML = bar(E.found.length + T(" of ", " van ") + E.list.m.length, "#lists") + '<div class="g-body ls">' + '<div class="ls-top"><p class="ls-t">' + esc(R.L(E.list.t)) + '</p><b class="ls-clock' + (secs0 <= 5 ? " low" : "") + '" id="clk">' + secs0 + "</b></div>" + standing() +
          '<p class="hs-meta ls-turn">' + R.av(E.players[E.turn]) + pl(E.turn) + T(", a name:", ", een naam:") + "</p>" + box(T("Type a name", "Typ een naam")) + '<button class="hs-btn quiet" id="pass" type="button">' + T("I pass (out)", "Ik pas (eruit)") + "</button>" + slots(E.list, E.found, E.by) + "</div>";
        const inp = el.querySelector("#lq");
        const go = r => { stop(); if(r.kind === "hit"){ R.sfx.good(); R.fx.buzz(10); } else { R.sfx.bad(); R.fx.buzz(30); } cover(); };
        inp.oninput = () => { const m = match(E.list, inp.value, E.found); if(m.hit) go(eachTry(E, inp.value)); };
        el.querySelector("#lf").onsubmit = e => { e.preventDefault(); const r = eachTry(E, inp.value);
          if(r.kind === "hit" || r.kind === "out") return go(r);
          const s = el.querySelector("#say"); if(s) s.innerHTML = r.kind === "dup" ? T("Already named. Another one.", "Al genoemd. Een andere.") : r.kind === "ambig" ? T("Which one? Add the first name.", "Welke? Typ de voornaam erbij.") : r.kind === "near" ? sayNear(r) + T(" Another one.", " Een andere.") : "";
          inp.value = ""; inp.focus({ preventScroll: true }); };
        el.querySelector("#pass").onclick = () => { eachOut(E, "pass"); go({ kind: "out" }); };
        inp.focus({ preventScroll: true });
      };
      paint();
      timer = setInterval(() => { const l = Math.max(0, Math.ceil((end0 - Date.now()) / 1000)), c = el.querySelector("#clk"); if(c){ c.textContent = l; c.classList.toggle("low", l <= 5); } if(l <= 3 && l > 0) R.sfx.tick();
        if(l <= 0){ stop(); eachOut(E, "time"); R.sfx.bad(); cover(); } }, 250);
    }
    function eachEnd(){
      stop();
      /* the save goes in the same moment BALL hears it: a reload after this can't log it again */
      R.live.drop("each");
      const w = E.win, id = E.gid || "lists-each-" + Date.now().toString(36);
      E.players.forEach((p, i) => R.ball.log("lists", { score: E.got[i], max: E.list.m.length, won: w === i, vs: true, mode: "friends", xp: R.ball.XP.listsEach(E.got[i], w === i), id,
        detail: { list: E.id, vs: E.players.length === 2 ? nm(E.players[1 - i]) : E.players.length - 1 + " friends", players: E.players.length }, label: ("One name each · " + (w === i ? "Won" : w == null ? "Shared" : "Out") + " · " + R.L(E.list.t)).slice(0, 80) }, p));
      R.ball.event("game_finish", { game: "lists", mode: "friends", list: E.id, players: E.players.length, found: E.found.length, of: E.list.m.length });
      el.innerHTML = bar(T("Full time", "Afgelopen"), "#lists") + '<div class="g-body end ls">' +
        '<h1 class="verdict">' + (w != null ? pl(w) + T(" wins", " wint") : T("Shared", "Gedeeld")) + "</h1><p class=\"hs-meta m-say\">" + (E.found.length >= E.list.m.length ? T("The whole list named!", "De hele lijst genoemd!") : T("The last one in.", "Als laatste over.")) + "</p>" + standing() +
        '<p class="ls-t">' + esc(R.L(E.list.t)) + "</p>" + slotsAll(E.list, E.found, E.by) +
        '<div class="end-go"><button class="go hs-btn" id="again">' + T("Another list", "Nog een lijst") + '</button><button class="go hs-btn dark" id="shelf">' + T("All the lists", "Alle lijsten") + "</button></div></div>";
      el.querySelector("#again").onclick = () => { R.sfx.tick(); eachSetup(null); };
      el.querySelector("#shelf").onclick = () => { R.sfx.tick(); shelf(); };
      R.sfx.applause(1.1); later(() => R.fx.party(), 300);
      R.fx.stagger(el.querySelector(".g-body"), ".verdict, .m-say, .ls-ppl, .ls-t, .ls-slots, .end-go", 0);
    }
    return () => { alive2 = false; stop(); };
  };

  R.howLists = () => [[T("Name them", "Noem ze"), T("Type a name: a right one lands in its place as you type. Surnames work when nobody else on the list has it; accents and one typo don’t matter. Each empty place shows its number as a clue.", "Typ een naam: een goede valt op zijn plek terwijl je typt. Een achternaam werkt als niemand anders op de lijst hem heeft; accenten en een tikfout maken niet uit. Elke lege plek toont zijn getal als hint.")],
    [T("Top 10s: three balls", "Top 10’s: drie ballen"), T("A name that isn’t on the list costs a ball; three gone and it’s over. A name just outside (#11 on) costs nothing and says how close it was.", "Een naam die niet op de lijst staat kost een bal; drie kwijt en het is voorbij. Een naam net erbuiten (#11 en verder) kost niets en zegt hoe dichtbij hij was.")],
    [T("Name them all: the clock", "Noem ze allemaal: de klok"), T("A list of all of them (every No. 1) runs against the clock, a minute and 10 seconds a name, and a miss costs nothing.", "Een lijst van allemaal (alle nummers 1) gaat tegen de klok, een minuut plus 10 seconden per naam, en een misser kost niets.")],
    [T("Medals", "Medailles"), T("Gold for the whole list, silver for 80%, bronze for half. Your best per list stays on the shelf.", "Goud voor de hele lijst, zilver voor 80%, brons voor de helft. Je beste per lijst blijft in de kast.")],
    [T("One name each", "Om de beurt een naam"), T("Two to six on one phone, a name each in turn with 25 seconds. A name not on the list, a pass or the clock and you’re out. The last one in wins; if the list runs out, the most names.", "Twee tot zes op één telefoon, om de beurt een naam met 25 seconden. Een naam die er niet op staat, passen of de tijd om en je ligt eruit. Wie overblijft wint; is de lijst op, dan wie de meeste namen had.")],
    [T("Checked", "Nagelezen"), T("Every list was read against its sources on 6 December 2026. Lists that can still move say when they’ll be checked again.", "Elke lijst is op 6 december 2026 nagelezen tegen de bronnen. Lijsten die nog kunnen veranderen zeggen wanneer ze opnieuw worden gecontroleerd.")]];
})(window.RACKET);

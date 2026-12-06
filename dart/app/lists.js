/* DARTS TOP 10s (round 6, #lists, game id lists): name everyone on a list. 31 lists of darts records
   (app/data/lists.json, built by _tools/r6-build.js from four checkers' files; every list read against its sources on the
   web on 6 Dec 2026, the log in _data/lists-check.md): every world champion, the majors' winners, nine-darters on TV,
   the highest TV averages, the world's top 10 now, Oranje's champions…
   The same game as RACKET's Top 10s (racket-r36/app/lists.js), in DART's house.

   Alone (#lists, a list, Play): type names; a right one lands in its place as you type. Each empty place shows its number
   ("16 titles", "3× · 2014") as a clue. A top 10 has three darts: a name that isn't on it costs one, a name just outside
   (#11 on) costs nothing and says how close it was. A list of all of them ("every PDC world champion") has a clock
   instead (60 s + 10 s a name, 2 to 7 minutes) and a miss costs nothing. Medals: gold for the whole list, silver for 80%,
   bronze for half; each list's best is kept per player.
   With friends (#lists-each, One name each): two to six players on this phone, a list, a name each in turn with 25
   seconds; a name that isn't on it, a pass or the clock and you're out. The last one in wins; if the list runs out
   first, the most names wins (level: shared).

   A typed name is matched on the full name, other names (MVG, Barney), and a surname nobody else on the list has; one
   typo is forgiven in a key of 7 letters or more, two in 12 or more, accents folded.
   Saved: dart.lists.v1 = { p: { player: { best: { list id: { f, n, m } }, golds, t } } } (sync: per list the better).
   BALL: only the phone's owner, game id "lists": alone { score: found, max, mode: "top10"/"all", level: list id, xp },
   with friends { score: named, max, vs: true, won or result "D", mode: "each" }.
   Round 7: One name each survives a reload (dart.friendslive.v1, slot "each", this phone only); a turn open at the reload
   counts as the clock running out. */
(function(D){
  const T = D.T, L = a => T(a[0], a[1]), esc = s => D.esc(s), KEY = "dart.lists.v1", DARTS = 3, TURN = 25;
  let DATA = null, loading = null;
  function load(){
    if(DATA) return Promise.resolve(DATA);
    return loading = loading || fetch("app/data/lists.json", { cache: "no-cache" }).then(r => { if(!r.ok) throw new Error("lists"); return r.json(); }).then(j => use(j)).catch(e => { loading = null; throw e; });
  }
  function use(j){ DATA = { lists: j.lists, byId: new Map(j.lists.map(l => [l.id, l])), groups: j.groups, asof: j.asof }; return DATA; }
  /* folded as _tools/r6-build.js folds the keys */
  const fold = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/ø/g, "o").replace(/ß/g, "ss").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  /* the edit distance with a swap, stopping early past max */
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
    /* "smith" with Michael Smith and Ross Smith on the list: the one not found yet, or which one */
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
  /* XP (DART's and BALL's, the same as RACKET's Top 10s): alone 20 + 5 a name (at most 60) + the medal; One name each
     20 + 5 a name + 30 for the winner */
  const xpOf = (found, md) => Math.min(120, 20 + Math.min(60, 5 * found) + ({ gold: 40, silver: 25, bronze: 10 }[md] || 0));
  const xpEach = (named, won) => Math.min(120, 20 + 5 * named + (won ? 30 : 0));

  /* ---------- a list alone (no DOM: _tests/r6-test.js) ---------- */
  function create(list, now){
    const timed = list.kind === "all";
    return { id: list.id, list, found: [], darts: timed ? null : DARTS, misses: [], timed, endAt: timed ? (now || Date.now()) + clock(list.m.length) * 1000 : 0, done: false, how: null, res: null };
  }
  /* typed: as you type (a hit only) or pressed (Enter): a miss then costs a dart on a top 10 */
  function attempt(g, typed, pressed, p){
    if(g.done) return { kind: "done" };
    const r = match(g.list, typed, g.found);
    if(r.hit){ g.found.push(r.hit.n); if(g.found.length >= g.list.m.length) finish(g, "all", p); return { kind: "hit", m: r.hit }; }
    if(!pressed) return { kind: "typing" };
    if(r.dup) return { kind: "dup" };
    if(r.ambig) return { kind: "ambig", t: r.ambig };
    if(r.near) return { kind: "near", near: r.near };
    if(fold(typed).length < 2) return { kind: "short" };
    if(g.timed){ g.misses.push(String(typed).trim()); return { kind: "miss" }; }
    g.darts--; g.misses.push(String(typed).trim());
    if(g.darts <= 0) finish(g, "darts", p);
    return { kind: "dart" };
  }
  const left = (g, now) => g.timed ? Math.max(0, Math.ceil((g.endAt - (now || Date.now())) / 1000)) : 0;
  const readAll = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" && v.p && typeof v.p === "object" ? v : { p: {} }; } catch(e){ return { p: {} }; } };
  const mine = (all, p) => { const v = all.p[p] || {}; return { best: v.best && typeof v.best === "object" ? v.best : {}, golds: v.golds | 0, t: v.t || 0 }; };
  const best = (id, p) => mine(readAll(), p == null ? D.store.me : p).best[id] || null;
  /* the end: all found, three darts, the clock, or given up. The best per list stays (more names, or a better medal) */
  function finish(g, how, p){
    if(g.done) return g.res;
    if(p == null) p = D.store.me;
    g.done = true; g.how = how;
    const f = g.found.length, n = g.list.m.length, md = how === "giveup" && !f ? null : medal(f, n);
    const all = readAll(), v = mine(all, p), b = v.best[g.id];
    const better = !b || f > b.f || (RANK[md] || 0) > (RANK[b.m] || 0);
    if(better) v.best[g.id] = { f: Math.max(f, b ? b.f : 0), n, m: b && (RANK[b.m] || 0) > (RANK[md] || 0) ? b.m : md };
    if(md === "gold" && !(b && b.m === "gold")) v.golds++;
    v.t = Date.now(); all.p[p] = v;
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e){}
    const xp = xpOf(f, md), prog = D.progress.award(p, "lists", xp, { medal: md, f, n, golds: v.golds });
    g.res = { f, n, medal: md, prev: b || null, xp, prog };
    if(p === D.store.me) D.ball.log("lists", { score: f, max: n, mode: g.list.kind, level: g.id, xp, id: "lists-" + g.id + "-" + Date.now().toString(36),
      label: (L(g.list.t) + " · " + f + T(" of ", " van ") + n + (md ? " · " + medalName(md) : "")).slice(0, 80) });
    D.ball.event("game_finish", { game: "lists", mode: "solo", list: g.id, found: f, of: n, medal: md, how });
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
      e.win = w.length === 1 ? w[0] : null; e.shared = w.length > 1 ? w : null; return;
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
  /* the end of One name each: XP for everyone on the phone, one log to BALL for the phone's owner if they played */
  function eachEnd(e){
    if(e.res) return e.res;
    const shared = !!(e.shared && e.shared.length), place = i => e.win === i || (shared && e.shared.includes(i)) ? 1 : 2;
    const rs = e.players.map((p, i) => D.progress.award(p, "lists", xpEach(e.got[i], e.win === i), { each: true, won: e.win === i }));
    const me = e.players.indexOf(D.store.me), id = e.gid || "lists-each-" + Date.now().toString(36);
    if(me >= 0){
      const others = e.players.filter((p, i) => i !== me).map(p => D.store.players[p] || "?");
      D.ball.log("lists", Object.assign({ score: e.got[me], max: e.list.m.length, vs: true, mode: "each", level: e.id, xp: xpEach(e.got[me], e.win === me), id,
        detail: { vs: D.friends.and(others) },
        label: (T("One name each · ", "Om de beurt · ") + (e.win === me ? T("Won", "Gewonnen") : place(me) === 1 ? T("Shared", "Gedeeld") : T("Out", "Eruit")) + " · " + L(e.list.t)).slice(0, 80) },
        place(me) === 1 && shared ? { result: "D" } : { won: e.win === me }));
    }
    D.ball.event("game_finish", { game: "lists", mode: "each", list: e.id, players: e.players.length, found: e.found.length, of: e.list.m.length });
    const ok = rs.filter(Boolean);
    e.res = ok.length ? { id: ok[0].id, players: [].concat(...ok.map(r => r.players)) } : null;
    return e.res;
  }

  /* ---------- the screens ---------- */
  const UNIT = { titles: ["title", "titles", "titel", "titels"], finals: ["final", "finals", "finale", "finales"], lost: ["final lost", "finals lost", "finale verloren", "finales verloren"],
    nines: ["nine-darter", "nine-darters", "negendarter", "negendarters"] };
  /* a value as the list counts it: "16 titles", "3× · 2014", "123.40", "#3", "1993" */
  function val(list, m){
    const u = list.u;
    if(u.startsWith("n:")){
      if(list.kind === "all" && m.f) return m.v === 1 ? String(m.f) : m.v + "× · " + m.f;
      const w = UNIT[u.slice(2)] || ["", "", "", ""], one = m.v === 1; return m.v + " " + T(one ? w[0] : w[1], one ? w[2] : w[3]);
    }
    if(u === "rank") return "#" + m.v;
    if(u === "avg") return Number(m.v).toFixed(2);
    return String(m.v);
  }
  const medalName = md => md === "gold" ? T("Gold", "Goud") : md === "silver" ? T("Silver", "Zilver") : md === "bronze" ? T("Bronze", "Brons") : "";
  const medalI = md => md ? '<i class="ls-medal ' + md + '" aria-label="' + medalName(md) + '"></i>' : "";
  const dartI = on => '<svg class="ls-dart' + (on ? "" : " gone") + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21l7.5-7.5M10.5 13.5l2-5 3 3-5 2zM15.5 8.5L19 5M17 3l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const rules = () => T(
    "<p><b>Name them.</b> Type a name: a right one lands in its place as you type. A surname works when nobody else on the list has it; accents and a typo don’t matter. Each empty place shows its number as a clue: “16 titles”, or for a list of winners how often and since when (“3× · 2014”).</p>" +
    "<p><b>A top 10: three darts.</b> A name that isn’t on the list costs a dart; three gone and it’s over. A name just outside costs nothing and says how close it was.</p>" +
    "<p><b>Name them all: the clock.</b> A list of all of them (every world champion) runs against the clock, a minute and 10 seconds a name, and a miss costs nothing.</p>" +
    "<p><b>Medals.</b> Gold for the whole list, silver for 80%, bronze for half. Your best per list stays.</p>" +
    "<p><b>One name each.</b> Two to six on one phone, a name each in turn with 25 seconds. A name not on the list, a pass or the clock and you’re out. The last one in wins; if the list runs out, the most names.</p>",
    "<p><b>Noem ze.</b> Typ een naam: een goede valt op zijn plek terwijl je typt. Een achternaam werkt als niemand anders op de lijst hem heeft; accenten en een tikfout maken niet uit. Elke lege plek toont zijn getal als hint: “16 titels”, of bij een lijst winnaars hoe vaak en sinds wanneer (“3× · 2014”).</p>" +
    "<p><b>Een top 10: drie pijlen.</b> Een naam die niet op de lijst staat kost een pijl; drie kwijt en het is voorbij. Een naam net erbuiten kost niets en zegt hoe dichtbij hij was.</p>" +
    "<p><b>Noem ze allemaal: de klok.</b> Een lijst van allemaal (alle wereldkampioenen) gaat tegen de klok, een minuut plus 10 seconden per naam, en een misser kost niets.</p>" +
    "<p><b>Medailles.</b> Goud voor de hele lijst, zilver voor 80%, brons voor de helft. Je beste per lijst blijft staan.</p>" +
    "<p><b>Om de beurt een naam.</b> Twee tot zes op één telefoon, om de beurt een naam met 25 seconden. Een naam die er niet op staat, passen of de tijd om en je ligt eruit. Wie overblijft wint; is de lijst op, dan wie de meeste namen had.</p>");

  D.lists = function(el){
    let live = true, G = null, E = null, timer = null, typed = "", say = "", pickP = null;
    const nm = i => D.store.players[i] || "?", later = (f, ms) => setTimeout(() => { if(live) f(); }, ms);
    const stop = () => { clearInterval(timer); timer = null; };
    const top = (title, back) => '<div class="g-top">' + D.back(back || "#spelen", "Menu") + "<b>" + title + "</b><span></span></div>";
    const NAME = () => T("Top 10s", "Top 10’s");
    const sub = location.hash.slice(1).split("-")[1] || "";
    el.innerHTML = top(NAME()) + '<div class="g-body ls">' + D.skel("match", T("Fetching the lists…", "De lijsten ophalen…")) + "</div>";
    load().then(() => { if(!live) return; const kept = sub === "each" && liveEach(); sub === "each" ? (kept ? eachOffer(kept) : eachSetup(null)) : shelf(); })
      .catch(() => { if(live) el.querySelector(".g-body").innerHTML = D.empty(T("The lists won’t load. Try again in a moment.", "De lijsten laden niet. Probeer het zo nog eens.")); });

    /* the shelf: the friends' card first, then the lists by group with your best on each */
    function shelf(){
      stop(); G = null; E = null;
      const n = DATA.lists.length, done = DATA.lists.filter(l => best(l.id)).length, golds = DATA.lists.filter(l => (best(l.id) || {}).m === "gold").length;
      el.innerHTML = top(NAME()) + D.band("lists-head") + '<div class="g-body ls ls-shelf">' +
        '<p class="lead">' + T("Name everyone on a list: every world champion, the majors’ winners, nine-darters on TV, Oranje’s best. Each list checked on ", "Noem iedereen op een lijst: alle wereldkampioenen, de winnaars van de grote toernooien, negendarters op tv, de beste Nederlanders. Elke lijst nagelezen op ") + stamp(DATA.asof) + ".</p>" +
        (done ? '<p class="lbl ls-tally">' + done + T(" of ", " van ") + n + T(" played", " gespeeld") + (golds ? " · " + golds + T(" gold", " goud") : "") + "</p>" : "") +
        '<a class="d-worlds ls-each-card" href="#lists-each"><span class="dw-mi" aria-hidden="true">' + D.lists.ICON + '</span><span class="dw-t"><span class="lbl">' + T("With friends", "Met vrienden") + "</span><b>" + T("One name each", "Om de beurt een naam") + "</b><small>" + T("2 to 6 on one phone. A miss and you’re out.", "2 tot 6 op één telefoon. Een misser en je ligt eruit.") + "</small></span><i>›</i></a>" +
        DATA.groups.map(([gid, en, nl]) => '<h2 class="hs-h2 ls-h">' + T(en, nl) + '</h2><div class="hs-rows ls-rows">' + DATA.lists.filter(l => l.g === gid).map(l => { const b = best(l.id);
          return '<button class="hs-row" type="button" data-id="' + l.id + '"><span><b>' + esc(L(l.t)) + "</b><small>" + (l.kind === "all" ? T("All ", "Alle ") + l.m.length + T(", against the clock", ", tegen de klok") : l.m.length + T(" names, three darts", " namen, drie pijlen")) + "</small></span>" +
            (b ? '<em class="ls-best">' + medalI(b.m) + b.f + "/" + b.n + "</em>" : "") + "</button>"; }).join("") + "</div>").join("") +
        D.rules(rules()) + "</div>";
      el.querySelectorAll(".ls-rows .hs-row").forEach(b => b.onclick = () => { D.sfx.tick(); intro(DATA.byId.get(b.dataset.id)); });
      D.fx.stagger(el.querySelector(".g-body"), ".lead, .ls-tally, .ls-each-card, .ls-h, .ls-rows", 0);
    }
    const stamp = s => { const d = new Date(s + "T12:00:00"); return d.toLocaleDateString(D.store.lang === "nl" ? "nl-NL" : "en-GB", { day: "numeric", month: "long", year: "numeric" }); };
    const checked = list => '<p class="note">' + T("Checked on ", "Nagelezen op ") + stamp(DATA.asof) + (list.recheck ? T(". It can still change: next check ", ". Kan nog veranderen: volgende controle ") + '<span class="nw">' + esc(list.recheck) + "</span>" : "") + ".</p>";
    /* a list's card: what it is, your best, alone or with friends */
    function intro(list){
      stop();
      const b = best(list.id), grp = DATA.groups.find(x => x[0] === list.g);
      el.innerHTML = top(NAME()) + '<div class="g-body ls">' +
        '<div class="ls-card"><p class="lbl">' + esc(T(grp[1], grp[2])) + "</p><h1>" + esc(L(list.t)) + "</h1><p>" + esc(L(list.s)) + "</p>" +
        '<p class="ls-rule">' + (list.kind === "all" ? T("All ", "Alle ") + list.m.length + " · " + Math.round(clock(list.m.length) / 60 * 2) / 2 + T(" minutes on the clock, a miss costs nothing.", " minuten op de klok, een misser kost niets.") : list.m.length + T(" names · three darts: a name not on it costs one, just outside costs nothing.", " namen · drie pijlen: een naam die er niet op staat kost er één, net erbuiten kost niets.")) + "</p>" +
        (b ? '<p class="ls-rule">' + T("Your best: ", "Je beste: ") + medalI(b.m) + "<b>" + b.f + "/" + b.n + "</b></p>" : "") + "</div>" +
        '<div class="row"><button class="go" id="solo">' + T("Play", "Spelen") + '</button><button class="go ghost" id="each">' + T("One name each, with friends", "Om de beurt, met vrienden") + "</button></div>" +
        checked(list) + '<div class="row"><button class="go ghost" id="back">' + T("All the lists", "Alle lijsten") + "</button></div></div>";
      el.querySelector("#solo").onclick = () => play(list);
      el.querySelector("#each").onclick = () => { D.sfx.tick(); eachSetup(list); };
      el.querySelector("#back").onclick = () => { D.sfx.tick(); shelf(); };
      D.fx.stagger(el.querySelector(".g-body"), ".ls-card, .row, .note", 0);
    }
    /* the places: found ones with the name, the rest with their number as a clue */
    const slots = (list, found, by) => '<ol class="ls-slots' + (list.m.length > 14 ? " dense" : "") + '">' + list.m.map(m => { const f = found.includes(m.n);
      return '<li class="' + (f ? "got" + (by && by[m.n] != null ? " p" + (by[m.n] % 3) : "") : "") + '"><span class="ls-r">' + (list.kind === "all" ? "" : m.r) + "</span><b>" + (f ? esc(m.n) : "") + "</b><em>" + esc(val(list, m)) + "</em></li>"; }).join("") + "</ol>";
    const box = ph => '<p class="gmsg ls-say" id="say" role="status">' + say + '</p><form class="gfield ls-form" id="lf"><input id="lq" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="' + ph + '" aria-label="' + T("Player’s name", "Naam van de speler") + '"><button class="go">' + T("Name", "Noem") + "</button></form>";
    const sayNear = (list, r) => T("Just outside: #", "Net erbuiten: #") + r.near.r + ", " + esc(val(list, r.near)) + ".";
    const mmss = l => Math.floor(l / 60) + ":" + String(l % 60).padStart(2, "0");

    /* ---------- alone ---------- */
    function play(list){
      G = create(list); say = ""; typed = "";
      D.ball.event("game_start", { game: "lists", mode: "solo", list: list.id });
      draw();
      if(G.timed) timer = setInterval(() => { const s = el.querySelector("#clk"); if(!G || G.done) return stop(); const l = left(G); if(s){ s.textContent = mmss(l); s.classList.toggle("low", l <= 15); } if(l <= 0){ stop(); finish(G, "clock"); end(); } }, 250);
    }
    function draw(){
      const list = G.list, l = left(G);
      el.innerHTML = top(G.found.length + T(" of ", " van ") + list.m.length) + '<div class="g-body ls ls-play">' +
        '<div class="ls-top"><p class="ls-t">' + esc(L(list.t)) + "</p>" + (G.timed ? '<b class="ls-clock" id="clk">' + mmss(l) + "</b>" :
          '<span class="ls-darts" aria-label="' + G.darts + T(" darts left", " pijlen over") + '">' + Array.from({ length: DARTS }, (_, i) => dartI(i < G.darts)).join("") + "</span>") + "</div>" +
        box(T("Type a name", "Typ een naam")) + slots(list, G.found) +
        '<div class="row"><button class="go ghost" id="give" type="button">' + T("I’m done: show the list", "Ik stop: laat de lijst zien") + "</button></div></div>";
      const inp = el.querySelector("#lq");
      inp.value = typed;
      inp.oninput = () => { typed = inp.value; const r = attempt(G, typed, false); if(r.kind === "hit") hit(r); };
      el.querySelector("#lf").onsubmit = e => { e.preventDefault(); const r = attempt(G, typed, true);
        if(r.kind === "hit") return hit(r);
        say = r.kind === "dup" ? T("Already on the board.", "Staat er al.") : r.kind === "ambig" ? T("Which one? Add the first name.", "Welke? Typ de voornaam erbij.") : r.kind === "near" ? sayNear(list, r) + T(" No dart lost.", " Geen pijl kwijt.") :
          r.kind === "dart" ? T("Not on this list. A dart gone.", "Staat niet op deze lijst. Een pijl kwijt.") : r.kind === "miss" ? T("Not on this list.", "Staat niet op deze lijst.") : say;
        if(r.kind === "dart" || r.kind === "miss"){ D.sfx.bad(); D.fx.buzz(20); }
        typed = ""; if(G.done) return end(); draw(); const q = el.querySelector("#lq"); if(q) q.focus({ preventScroll: true }); };
      el.querySelector("#give").onclick = () => { stop(); finish(G, "giveup"); end(); };
      inp.focus({ preventScroll: true });
    }
    function hit(r){
      D.sfx.good(); D.fx.buzz(10); say = esc(r.m.n) + " · " + esc(val(G.list, r.m)); typed = "";
      if(G.done){ stop(); return later(end, 400); }
      draw();
    }
    /* the whole list at the end: found bright, the rest dimmed but named */
    const slotsAll = (list, found, by) => '<ol class="ls-slots all' + (list.m.length > 14 ? " dense" : "") + '">' + list.m.map(m => { const f = found.includes(m.n);
      return '<li class="' + (f ? "got" + (by && by[m.n] != null ? " p" + (by[m.n] % 3) : "") : "miss") + '"><span class="ls-r">' + (list.kind === "all" ? "" : m.r) + "</span><b>" + esc(m.n) + "</b><em>" + esc(val(list, m)) + "</em></li>"; }).join("") + "</ol>";
    function end(){
      stop();
      const g = G, list = g.list, res = g.res;
      const line = T("DART Top 10s · ", "DART Top 10’s · ") + L(list.t) + ": " + res.f + "/" + res.n + (res.medal ? " · " + medalName(res.medal) : "");
      el.innerHTML = top(T("The whole list", "De hele lijst")) + '<div class="g-body end ls">' +
        '<p class="verdict">' + medalI(res.medal) + res.f + T(" of ", " van ") + res.n + "</p><p class=\"lead\">" + (res.medal ? medalName(res.medal) + (res.medal === "gold" ? T(": the whole list!", ": de hele lijst!") : ".") : g.how === "darts" ? T("Three darts gone.", "Drie pijlen kwijt.") : g.how === "clock" ? T("Time’s up.", "De tijd is om.") : T("Next time.", "Volgende keer.")) +
          (res.prev && res.f > res.prev.f ? " " + T("A new best.", "Een nieuw record.") : "") + "</p>" +
        '<p class="ls-t">' + esc(L(list.t)) + "</p>" + slotsAll(list, g.found) +
        (list.more && list.more.length ? '<p class="note ls-more"><b>' + T("Just outside: ", "Net erbuiten: ") + "</b>" + list.more.map(m => esc(m.n) + " (" + esc(val(list, m)) + ")").join(", ") + "</p>" : "") +
        '<div class="prog-slot"></div>' +
        '<button class="go" id="share">' + T("Share", "Delen") + "</button>" +
        '<div class="row"><button class="go ghost" id="again">' + T("Another list", "Nog een lijst") + '</button><button class="go ghost" id="each">' + T("This list with friends", "Deze lijst met vrienden") + "</button></div>" + checked(list) + "</div>";
      const btn = el.querySelector("#share");
      const pic = D.card.ready(() => D.card.lists({ title: L(list.t), f: res.f, n: res.n, medal: res.medal, medalName: medalName(res.medal), found: list.m.map(m => g.found.includes(m.n)), name: nm(D.store.me) }));
      btn.onclick = () => { D.ball.event("share", { game: "lists", list: list.id }); D.card.share(pic, line, btn, NAME(), "dart-lists.png"); };
      el.querySelector("#again").onclick = () => { D.sfx.tick(); shelf(); };
      el.querySelector("#each").onclick = () => { D.sfx.tick(); eachSetup(list); };
      if(res.prog) D.progress.render(el.querySelector(".prog-slot"), res.prog, 700, { party: false }); else el.querySelector(".prog-slot").remove();
      if(res.medal){ D.sfx.good(); if(res.medal === "gold") later(() => D.fx.party(), 300); } else D.sfx.bad();
      D.fx.stagger(el.querySelector(".g-body"), ".verdict, .lead, .ls-t, .ls-slots, .ls-more, #share, .row, .note", 0);
    }

    /* ---------- One name each ---------- */
    function eachSetup(list){
      stop(); E = null;
      const P = D.store.players, me = D.store.me;
      if(!pickP) pickP = P.map((p, i) => i).slice(0, 6);
      pickP = pickP.filter(i => i < P.length && P[i]);
      if(!pickP.includes(me)) pickP.unshift(me);
      el.innerHTML = top(T("One name each", "Om de beurt een naam")) + '<div class="g-body ls ms fr">' +
        '<div class="ls-card"><p class="lbl">' + T("With friends, one phone", "Met vrienden, één telefoon") + "</p><h1>" + (list ? esc(L(list.t)) : T("A list the phone picks", "Een lijst die de telefoon kiest")) + "</h1><p>" +
          T("A name each, in turn, with 25 seconds. Not on the list, a pass or the clock, and you’re out. The last one in wins.", "Om de beurt een naam, met 25 seconden. Staat hij er niet op, pas je of is de tijd om, dan lig je eruit. Wie overblijft wint.") + "</p></div>" +
        '<div class="ms-row wide"><span>' + T("Who’s playing? (2 to 6)", "Wie spelen er? (2 tot 6)") + '</span><div id="who"></div></div>' +
        '<div class="ms-go"><button class="go" id="go">' + T("Start", "Beginnen") + '</button><p class="count" id="ld"></p></div>' + D.rules(rules()) + "</div>";
      const who = el.querySelector("#who"), go = el.querySelector("#go"), ld = el.querySelector("#ld");
      const changed = () => { D.friends.who(who, pickP, 6, changed); go.disabled = pickP.length < 2; ld.textContent = pickP.length < 2 ? T("Add a friend to play: two or more.", "Voeg een vriend toe: met z’n tweeën of meer.") : T(pickP.length + " players", pickP.length + " spelers"); };
      changed();
      go.onclick = () => {
        const pool = DATA.lists.filter(l => l.m.length >= 8);
        const Ls = list || pool[Math.floor(Math.random() * pool.length)];
        E = each(Ls, pickP); say = "";
        E.gid = "lists-each-" + Date.now().toString(36);
        D.ball.event("game_start", { game: "lists", mode: "each", list: Ls.id, players: pickP.length });
        cover();
      };
      D.fx.stagger(el.querySelector(".g-body"), ".ls-card, .ms-row, .ms-go", 0);
    }
    const pl = i => esc(nm(E.players[i]));
    const standing = () => '<div class="ls-ppl">' + E.players.map((p, i) => '<span class="ls-pp' + (E.out[i] ? " out" : i === E.turn && !E.done ? " up" : "") + '">' + D.av(p) + esc(nm(p)) + " <em>" + E.got[i] + "</em></span>").join("") + "</div>";
    function lastSay(){
      const l = E.last; if(!l) return "";
      return '<p class="gmsg ls-last">' + (l.ok ? pl(l.who) + ": <b>" + esc(l.n) + "</b>." : pl(l.who) + (l.why === "time" ? T(" ran out of time: out.", ": tijd om, eruit.") : l.why === "pass" ? T(" passed: out.", " paste: eruit.") : T(": “", ": “") + esc(l.n || "") + T("” isn’t on it. Out.", "” staat er niet op. Eruit."))) + "</p>";
    }
    /* kept at every step (round 7): the game without its list (the list's id), and open while a turn's clock runs */
    function keepEach(open){
      const x = Object.assign({}, E, { list: null, res: null });
      D.friends.liveSet("each", { e: x, open: !!open, who: D.friends.whoOf(E.players),
        line: E.done ? ["The winner is waiting", "De winnaar wacht"] : [E.list.t[0].slice(0, 40) + " · " + nm(E.players[E.turn]) + " is up", E.list.t[1].slice(0, 40) + " · " + nm(E.players[E.turn]) + " is aan de beurt"] });
    }
    function cover(){
      stop();
      keepEach(false);
      if(E.done) return eachDone();
      el.innerHTML = top(E.found.length + T(" of ", " van ") + E.list.m.length) + '<div class="g-body ls end">' + '<p class="ls-t">' + esc(L(E.list.t)) + "</p>" + standing() + lastSay() +
        '<p class="lbl">' + T("Pass the phone", "Telefoon doorgeven") + '</p><p class="pass-n">' + pl(E.turn) + "</p><p class=\"lead\">" + T("25 seconds for a name on the list. The clock starts when you tap.", "25 seconden voor een naam op de lijst. De klok loopt als je tikt.") + "</p>" +
        '<div class="row"><button class="go" id="ready">' + T("I’m ready", "Ik sta klaar") + "</button></div>" + slots(E.list, E.found, E.by) + "</div>";
      el.querySelector("#ready").onclick = () => { D.sfx.tick(); turnUp(); };
    }
    function turnUp(){
      const end0 = Date.now() + TURN * 1000;
      say = "";
      keepEach(true);
      el.innerHTML = top(E.found.length + T(" of ", " van ") + E.list.m.length) + '<div class="g-body ls ls-play"><div class="ls-top"><p class="ls-t">' + esc(L(E.list.t)) + '</p><b class="ls-clock" id="clk">' + TURN + "</b></div>" + standing() +
        '<p class="lbl ls-turn">' + D.av(E.players[E.turn]) + pl(E.turn) + T(", a name:", ", een naam:") + "</p>" + box(T("Type a name", "Typ een naam")) +
        '<div class="row"><button class="go ghost" id="pass" type="button">' + T("I pass (out)", "Ik pas (eruit)") + "</button></div>" + slots(E.list, E.found, E.by) + "</div>";
      const inp = el.querySelector("#lq");
      const go = r => { stop(); if(r.kind === "hit"){ D.sfx.good(); D.fx.buzz(10); } else { D.sfx.bad(); D.fx.buzz(30); } cover(); };
      inp.oninput = () => { const m = match(E.list, inp.value, E.found); if(m.hit) go(eachTry(E, inp.value)); };
      el.querySelector("#lf").onsubmit = e => { e.preventDefault(); const r = eachTry(E, inp.value);
        if(r.kind === "hit" || r.kind === "out") return go(r);
        const s = el.querySelector("#say"); if(s) s.innerHTML = r.kind === "dup" ? T("Already named. Another one.", "Al genoemd. Een andere.") : r.kind === "ambig" ? T("Which one? Add the first name.", "Welke? Typ de voornaam erbij.") : r.kind === "near" ? sayNear(E.list, r) + T(" Another one.", " Een andere.") : "";
        inp.value = ""; inp.focus({ preventScroll: true }); };
      el.querySelector("#pass").onclick = () => { eachOut(E, "pass"); go({ kind: "out" }); };
      inp.focus({ preventScroll: true });
      timer = setInterval(() => { const l = Math.max(0, Math.ceil((end0 - Date.now()) / 1000)), c = el.querySelector("#clk"); if(c){ c.textContent = l; c.classList.toggle("low", l <= 5); } if(l <= 3 && l > 0) D.sfx.tick();
        if(l <= 0){ stop(); eachOut(E, "time"); D.sfx.bad(); cover(); } }, 250);
    }
    function eachDone(){
      stop();
      /* over: nothing left to carry on, before the one log to BALL */
      D.friends.liveClear("each");
      const w = E.win, prog = eachEnd(E), shared = E.shared && E.shared.length, meIn = E.players.indexOf(D.store.me), meWon = meIn >= 0 && (w === meIn || (shared && E.shared.includes(meIn)));
      el.innerHTML = top(T("Full time", "Afgelopen")) + '<div class="g-body end ls">' +
        '<p class="verdict">' + (w != null ? pl(w) + T(" wins!", " wint!") : shared ? esc(D.friends.and(E.shared.map(i => nm(E.players[i])))) + T(" share it", " delen de winst") : T("Nobody left", "Niemand over")) + "</p><p class=\"lead\">" + (E.found.length >= E.list.m.length ? T("The whole list named!", "De hele lijst genoemd!") : T("The last one in.", "Als laatste over.")) + "</p>" + standing() +
        '<p class="ls-t">' + esc(L(E.list.t)) + "</p>" + slotsAll(E.list, E.found, E.by) + '<div class="prog-slot"></div>' +
        '<div class="row"><button class="go" id="again">' + T("Another list", "Nog een lijst") + '</button><button class="go ghost" id="shelf">' + T("All the lists", "Alle lijsten") + "</button></div></div>";
      el.querySelector("#again").onclick = () => { D.sfx.tick(); eachSetup(null); };
      el.querySelector("#shelf").onclick = () => { D.sfx.tick(); shelf(); };
      if(prog) D.progress.render(el.querySelector(".prog-slot"), prog, 700, { party: false }); else el.querySelector(".prog-slot").remove();
      /* confetti only when the phone's owner wins or shares the win */
      if(meWon){ D.sfx.good(); later(() => D.fx.party(), 300); }
      D.fx.stagger(el.querySelector(".g-body"), ".verdict, .lead, .ls-ppl, .ls-t, .ls-slots, .row", 0);
    }
    /* a game left behind by a reload: the names so far, then carry on or a new one */
    function liveEach(){
      const k = D.friends.liveGet("each"), e = k && k.e, l = e && DATA.byId.get(e.id);
      return l && Array.isArray(e.players) && Array.isArray(e.found) ? Object.assign(k, { L: l }) : null;
    }
    function eachOffer(k){
      const e = k.e;
      D.friends.offer(el, { top: top(T("One name each", "Om de beurt een naam")),
        board: D.friends.liveBoard(e.players.map((p, i) => ({ n: nm(p), pc: "var(--p" + (p % 3) + ")", big: e.got[i], s: e.out[i] ? T("out", "eruit") : T("names", "namen") }))),
        lead: esc(L(k.L.t)) + " · " + e.found.length + T(" of ", " van ") + k.L.m.length + (e.done ? "" : " · " + esc(nm(e.players[e.turn])) + T(" is up", " is aan de beurt")),
        note: k.open ? T("The turn that was open counts as the clock running out.", "De beurt die openstond, telt als tijd om.") : "",
        carry: () => {
          if(!live) return;
          E = Object.assign(e, { list: k.L }); say = "";
          D.ball.event("game_resume", { game: "lists", mode: "each", list: e.id, players: e.players.length });
          /* a turn open at the reload: the clock ran out */
          if(k.open && !E.done) eachOut(E, "time");
          cover();
        },
        fresh: () => { D.friends.liveClear("each"); eachSetup(null); } });
    }
    return () => { live = false; stop(); };
  };

  /* Home's line: how many played, how many gold */
  function cardText(){
    const v = mine(readAll(), D.store.me), ids = Object.keys(v.best);
    return ids.length ? T(ids.length + " played · " + v.golds + " gold", ids.length + " gespeeld · " + v.golds + " goud") : "";
  }
  D.lists.ICON = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8h14M12 16h14M12 24h14"/><path d="M5 6.5l1.5-1.2V11M4.6 14.6a1.8 1.8 0 0 1 3.4.9c0 1.2-3.4 2.6-3.4 2.6H8M4.8 21.6h2.6l-1.4 1.6a1.5 1.5 0 1 1-1.2 2.4"/></svg>';
  Object.assign(D.lists, { KEY, DARTS, TURN, load, use, fold, match, medal, clock, create, attempt, left, finish, best, readAll, each, eachTry, eachOut, eachEnd, alive, dl, val, xpOf, xpEach, cardText, rules });
  /* the loaded file (null until load); a getter, which Object.assign would copy as its value */
  Object.defineProperty(D.lists, "data", { get: () => DATA });
})(window.DART);

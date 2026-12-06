/* NETHERLANDS v ENGLAND (round 6, #nleng, game id nleng): a quick-fire duel, like penalties. Pick a side; each side gets
   questions about its own country's darts, in turn, eight seconds each. Five each; the most right wins, and level after
   five goes to sudden death (a question each until one misses and the other doesn't, ten each at most, then it's a draw).
   It's decided early when one side can't catch up, as in a shoot-out.
   Against the computer (it answers its own country's questions at its level: pub, county or pro) or two on one phone,
   each a side (the phone stays on the table, the side whose turn it is lights up).
   The questions: the bank's rows about a country (the "Dutch darts" deck, a row's player, or a row that names that
   country's darters and not the other's, from app/data/darters.json), plus a few worked out from that table (a nickname,
   the year born, world titles). Only the phone's owner goes to BALL (game id nleng, vs: true).
   Saved: dart.nleng.v1 = { p: { player: { w, l, d, best, side } } } (sync: the higher of each count, side the newer).
   Round 7: a duel in play survives a reload (dart.friendslive.v1, slot "nleng", this phone only); a question open at the
   reload counts as too late (the computer's is asked again). */
(function(D){
  const T = D.T, esc = s => D.esc(s), KEY = "dart.nleng.v1", EACH = 5, MAXQ = 10, TIME = 8;
  const SIDES = { NED: ["Netherlands", "Nederland", "Oranje", "Oranje"], ENG: ["England", "Engeland", "England", "Engeland"] };
  const sideName = s => T(SIDES[s][0], SIDES[s][1]);
  const other = s => s === "NED" ? "ENG" : "NED";
  /* the computer's levels: how often it gets its own question right */
  const CPU = { pub: [0.55, "Pub player", "Kroegspeler"], county: [0.7, "County player", "Clubspeler"], pro: [0.85, "Pro", "Prof"] };

  /* ---------- the questions ---------- */
  const fold = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  let DART = null, NAMES = null;
  function loadDarters(){
    if(DART) return Promise.resolve(DART);
    return fetch("app/data/darters.json", { cache: "no-cache" }).then(r => { if(!r.ok) throw new Error("darters"); return r.json(); }).then(useDarters);
  }
  function useDarters(j){
    DART = j;
    /* the names a row can name a darter by: the full name, and a surname (with its particles) no other darter has */
    const sur = n => { const w = fold(n).split(" "); let k = w.length - 1; while(k > 1 && /^(van|de|der|den|von)$/.test(w[k - 1])) k--; return w.slice(k).join(" "); };
    const count = new Map(); j.players.forEach(p => { const s = sur(p.name); count.set(s, (count.get(s) || 0) + 1); });
    NAMES = j.players.map(p => { const s = sur(p.name), keys = [fold(p.name)]; if(count.get(s) === 1 && s.length >= 5) keys.push(s); return { nat: p.nat, keys }; });
    return DART;
  }
  /* the nations a row names: its player, and every darter whose name is in the question or the answer */
  function natsOf(q){
    const txt = " " + fold([q.q, q.a, q.en && q.en.q, q.en && q.en.a].join(" ")) + " ", out = new Set();
    if(q.player){ const p = DART.players.find(x => x.name === q.player); if(p) out.add(p.nat); }
    NAMES.forEach(n => { if(n.keys.some(k => txt.includes(" " + k + " "))) out.add(n.nat); });
    return out;
  }
  /* a row's side: NED or ENG, or null (both, neither, or another nation's darter in it) */
  function sideOf(q){
    if(q.sport !== "darts" || q.gen) return null;
    const n = natsOf(q);
    if(q.deck === "nederland" && !n.has("ENG")) return "NED";
    if(n.size === 1 && (n.has("NED") || n.has("ENG"))) return [...n][0];
    return null;
  }
  /* worked out from the player table (checked row by row, _data/darters-check.md): a nickname, the year born, world titles */
  function made(side){
    const P = DART.players.filter(p => p.nat === side && (p.rk <= 32 || p.t.some(x => x > 0))), out = [];
    const nicks = P.filter(p => p.nick);
    const pick3 = (arr, not) => D.qs.shuffle(arr.filter(x => x !== not)).slice(0, 3);
    P.forEach(p => {
      if(p.nick && nicks.length >= 4) out.push({ id: "nl-n-" + p.id, gen: true, tier: "easy", q: T("Which nickname does " + p.name + " go by?", "Welke bijnaam heeft " + p.name + "?"), a: p.nick, o: pick3(nicks.map(x => x.nick), p.nick), sub: "" });
      if(p.born) out.push({ id: "nl-b-" + p.id, gen: true, tier: "medium", q: T("In which year was " + p.name + " born?", "In welk jaar is " + p.name + " geboren?"), a: String(p.born), o: [p.born + 1, p.born - 2, p.born + 3].map(String), sub: "" });
      const t = p.t.reduce((s, x) => s + x, 0);
      if(t > 0) out.push({ id: "nl-t-" + p.id, gen: true, tier: "medium", q: T("How many world titles has " + p.name + " won? (the World Championships of all three bodies together)", "Hoeveel wereldtitels won " + p.name + "? (de WK’s van alle drie de bonden samen)"), a: String(t), o: [t + 1, t > 1 ? t - 1 : t + 2, t + 3].map(String),
        sub: T("As of " + DART.asof + ".", "Stand van " + DART.asof + ".") });
    });
    return out;
  }
  /* a side's questions for one duel: the bank's first (never asked first, as the picker does), the table's to fill up */
  function deck(side, n){
    const seen = (() => { try { return JSON.parse(localStorage.getItem("dart.seen") || "[]"); } catch(e){ return []; } })(), when = new Map(seen.map((id, i) => [id, i]));
    const bank = D.qs.shuffle(D.qs.rows().filter(q => sideOf(q) === side)).sort((a, b) => (when.has(a.id) ? when.get(a.id) : -1) - (when.has(b.id) ? when.get(b.id) : -1));
    const rows = bank.slice(0, Math.ceil(n * 0.7)).map(D.qs.local);
    D.qs.asked(rows.map(q => q.id));
    const gen = D.qs.shuffle(made(side)).slice(0, n - rows.length).map(q => Object.assign(q, { opts: D.qs.shuffle([q.a].concat(q.o)) }));
    return D.qs.shuffle(rows.concat(gen)).concat(bank.slice(Math.ceil(n * 0.7), n + 4).map(D.qs.local));
  }

  /* ---------- the duel (no DOM: _tests/r6-test.js) ---------- */
  function create(mySide, vs){
    return { sides: [mySide, other(mySide)], vs: vs || { cpu: "county" }, sc: [0, 0], asked: [0, 0], marks: [[], []], turn: 0, done: false, win: null };
  }
  /* is it decided? Within the first five each, when one side can't catch up; after, when a pair of questions ends unequal */
  function decided(g){
    const [a, b] = g.asked, [x, y] = g.sc;
    if(a <= EACH && b <= EACH){
      if(x > y + (EACH - b)) return 0;
      if(y > x + (EACH - a)) return 1;
      if(a === EACH && b === EACH && x === y) return null;
      return a === EACH && b === EACH ? (x > y ? 0 : 1) : null;
    }
    if(a === b) return x === y ? (a >= MAXQ ? -1 : null) : x > y ? 0 : 1;
    return null;
  }
  function answer(g, right){
    if(g.done) return g;
    const s = g.turn;
    g.marks[s].push(!!right); g.asked[s]++; if(right) g.sc[s]++;
    g.turn = 1 - s;
    const w = decided(g);
    if(w !== null){ g.done = true; g.win = w; }
    return g;
  }
  /* XP for the phone's owner (DART's and BALL's): 30 + 10 a right answer + 40 for a win (a draw 20), at most 150 */
  const xpOf = (right, win) => Math.min(150, 30 + 10 * right + (win === 1 ? 40 : win === 0 ? 20 : 0));
  const readAll = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" && v.p && typeof v.p === "object" ? v : { p: {} }; } catch(e){ return { p: {} }; } };
  const mine = p => { const v = readAll().p[p] || {}; return { w: v.w | 0, l: v.l | 0, d: v.d | 0, best: v.best | 0, side: v.side === "ENG" ? "ENG" : "NED" }; };
  /* the end: every person on the phone their record and XP; the owner's line to BALL */
  function finish(g, players){
    if(g.res) return g.res;
    const all = readAll(), rs = [];
    players.forEach((p, k) => {
      if(p == null) return;
      const v = mine(p), res = g.win === -1 ? 0 : g.win === k ? 1 : -1;
      if(res === 1) v.w++; else if(res === -1) v.l++; else v.d++;
      v.best = Math.max(v.best, g.sc[k]); v.side = g.sides[k];
      all.p[p] = v;
      rs.push(D.progress.award(p, "nleng", xpOf(g.sc[k], res), { won: res === 1, right: g.sc[k], asked: g.asked[k], side: g.sides[k] }));
    });
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e){}
    const me = players.indexOf(D.store.me);
    if(me >= 0){
      const res = g.win === -1 ? 0 : g.win === me ? 1 : -1, vs = players[1 - me] == null ? T("the computer", "de computer") : D.store.players[players[1 - me]] || "?";
      D.ball.log("nleng", Object.assign({ score: g.sc[me], max: g.asked[me], vs: true, mode: players[1 - me] == null ? "cpu" : "friend", level: g.sides[me], xp: xpOf(g.sc[me], res), id: "nleng-" + Date.now().toString(36),
        detail: { vs }, label: sideName(g.sides[me]) + " " + g.sc[me] + "–" + g.sc[1 - me] + " " + sideName(g.sides[1 - me]) + " · " + (res === 1 ? T("won", "gewonnen") : res === 0 ? T("draw", "gelijk") : T("lost", "verloren")) },
        res === 0 ? { result: "D" } : { won: res === 1 }));
    }
    D.ball.event("game_finish", { game: "nleng", side: g.sides[0], cpu: players[1] == null ? g.vs.cpu : null, sc: g.sc[0], against: g.sc[1], win: g.win });
    const ok = rs.filter(Boolean);
    g.res = ok.length ? { id: ok[0].id, players: [].concat(...ok.map(r => r.players)) } : null;
    return g.res;
  }

  /* ---------- the screen ---------- */
  const flag = s => '<i class="nl-flag ' + s + '" aria-hidden="true"></i>';
  const rules = () => T(
    "<p><b>A shoot-out of questions.</b> Pick a side, Oranje or England. Each side gets questions about its own country’s darts, in turn, eight seconds each.</p>" +
    "<p><b>Five each.</b> The most right wins. Level after five: sudden death, a question each until one side misses and the other doesn’t. It’s over early when one side can’t catch up.</p>" +
    "<p><b>Against the computer</b> (a pub player, a county player or a pro) or <b>with a friend</b> on one phone, each a side: leave the phone between you, the side whose turn it is lights up.</p>",
    "<p><b>Een penaltyserie met vragen.</b> Kies een kant, Oranje of Engeland. Elke kant krijgt vragen over het darts van het eigen land, om de beurt, acht seconden per vraag.</p>" +
    "<p><b>Vijf per kant.</b> De meeste goed wint. Gelijk na vijf: sudden death, een vraag per kant tot de een mist en de ander niet. Het is eerder voorbij als een kant niet meer kan inhalen.</p>" +
    "<p><b>Tegen de computer</b> (een kroegspeler, een clubspeler of een prof) of <b>met een vriend</b> op één telefoon, ieder een kant: leg de telefoon tussen jullie in, de kant die aan de beurt is licht op.</p>");

  D.nleng = function(el){
    let live = true, G = null, players = null, timer = null, wait = null;
    const NAME = () => T("Netherlands v England", "Nederland\u00a0– Engeland");
    const top = () => '<div class="g-top">' + D.back("#spelen", "Stop") + "<b>" + NAME() + "</b><span></span></div>";
    const stop = () => { if(timer){ timer.stop(); timer = null; } clearTimeout(wait); };
    const later = (f, ms) => { clearTimeout(wait); wait = setTimeout(() => live && f(), ms); };
    const me = D.store.me, v0 = mine(me);
    let side = v0.side, sel = [me], cpu = "county";
    el.innerHTML = top() + '<div class="g-body nl">' + D.skel("match", T("Fetching the questions…", "De vragen ophalen…")) + "</div>";
    Promise.all([D.qs.load(), loadDarters()]).then(() => { if(!live) return; const k = D.friends.liveGet("nleng"); k && k.G && k.Q ? offer(k) : setup(); })
      .catch(() => { if(live) el.querySelector(".g-body").innerHTML = D.empty(T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens.")); });

    function setup(){
      stop();
      const v = mine(me), F = D.friends;
      el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>" + NAME() + "</b><span></span></div>" + D.band("nleng-head") +
        '<div class="g-body ms fr nl"><p class="lead">' + T("A shoot-out of questions about your own country’s darts. Five each, then sudden death.", "Een penaltyserie met vragen over het darts van je eigen land. Vijf per kant, dan sudden death.") + "</p>" +
        '<div class="nl-pick" id="side">' + ["NED", "ENG"].map(s => '<button type="button" data-v="' + s + '" class="' + (s === side ? "on" : "") + '" aria-pressed="' + (s === side) + '">' + flag(s) + "<b>" + T(SIDES[s][2], SIDES[s][3]) + "</b><small>" + T("your side", "jouw kant") + "</small></button>").join("") + "</div>" +
        '<div class="ms-row wide"><span>' + T("Who’s playing? Alone against the computer, or a friend takes the other side", "Wie spelen er? Alleen tegen de computer, of een vriend neemt de andere kant") + '</span><div id="who"></div></div>' +
        '<div id="cpuRow">' + F.line(T("The computer", "De computer"), "cpu", Object.keys(CPU).map(k => F.chip(k, T(CPU[k][1], CPU[k][2]))).join(""), "wide") + "</div>" +
        '<div class="ms-go"><button class="go" id="go">' + T("Kick off", "Aftrap") + '</button><p class="count" id="ld"></p></div>' +
        (v.w + v.l + v.d ? '<p class="note">' + T("Your record: ", "Jouw stand: ") + v.w + T(" won, ", " gewonnen, ") + v.d + T(" level, ", " gelijk, ") + v.l + T(" lost", " verloren") + "</p>" : "") + D.rules(rules()) + "</div>";
      const who = el.querySelector("#who"), ld = el.querySelector("#ld"), cpuRow = el.querySelector("#cpuRow");
      const info = () => { const fr = sel.length > 1; cpuRow.hidden = fr;
        ld.textContent = fr ? T(D.store.players[sel[1]] + " plays " + sideName(other(side)), D.store.players[sel[1]] + " speelt voor " + sideName(other(side))) : T("The computer plays " + sideName(other(side)), "De computer speelt voor " + sideName(other(side))); };
      const changed = () => { F.who(who, sel, 2, changed); info(); };
      changed();
      el.querySelectorAll("#side button").forEach(b => b.onclick = () => { side = b.dataset.v; D.sfx.tick(); el.querySelectorAll("#side button").forEach(x => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); info(); });
      F.pickRow(el, "cpu", () => cpu, x => { cpu = x; });
      el.querySelector("#go").onclick = () => kick();
      D.fx.stagger(el.querySelector(".g-body"), ".lead, .nl-pick, .ms-row, #cpuRow, .ms-go", 0);
    }
    let Q = null;
    function kick(){
      players = [me, sel.length > 1 ? sel[1] : null];
      G = create(side, players[1] == null ? { cpu } : { friend: players[1] });
      Q = [deck(G.sides[0], MAXQ), deck(G.sides[1], MAXQ)];
      D.ball.event("game_start", { game: "nleng", side, cpu: players[1] == null ? cpu : null, friend: players[1] != null });
      keep(false);
      turn();
    }
    /* kept at every step (round 7); open: a person's question is on screen */
    const keep = open => D.friends.liveSet("nleng", { G, Q, players, open: !!open, who: D.friends.whoOf(players),
      line: G.done ? ["Full time: see the result", "Afgelopen: bekijk de uitslag"] : [SIDES[G.sides[0]][2] + " " + G.sc[0] + "–" + G.sc[1] + " " + SIDES[G.sides[1]][2], SIDES[G.sides[0]][3] + " " + G.sc[0] + "–" + G.sc[1] + " " + SIDES[G.sides[1]][3]] });
    const who = k => players[k] == null ? T("The computer", "De computer") : D.store.players[players[k]] || "?";
    const board = () => '<div class="nl-board">' + [0, 1].map(k => '<div class="nl-side' + (G.turn === k && !G.done ? " up" : "") + (k === 1 ? " r" : "") + '">' + flag(G.sides[k]) +
      '<span class="nl-nm"><b>' + T(SIDES[G.sides[k]][2], SIDES[G.sides[k]][3]) + "</b><small>" + esc(who(k)) + '</small></span><b class="nl-sc">' + G.sc[k] + "</b>" +
      '<span class="nl-pens">' + Array.from({ length: Math.max(EACH, G.asked[k]) }, (_, i) => '<i class="' + (i < G.marks[k].length ? (G.marks[k][i] ? "ok" : "bad") : "") + '"></i>').join("") + "</span></div>").join("") + "</div>";
    function turn(){
      stop();
      if(G.done) return end();
      const k = G.turn, q = Q[k][G.asked[k]] || Q[k][G.asked[k] % Q[k].length], cpuTurn = players[k] == null, sd = G.asked[0] >= EACH && G.asked[1] >= EACH;
      let done = false;
      el.innerHTML = top() + '<div class="g-body quiz nl nl-play">' + board() +
        '<p class="lbl nl-who">' + (sd ? T("Sudden death · ", "Sudden death · ") : "") + flag(G.sides[k]) + esc(cpuTurn ? T("The computer answers for ", "De computer antwoordt voor ") + sideName(G.sides[k]) : T(who(k) + ", for ", who(k) + ", voor ") + sideName(G.sides[k])) + "</p>" +
        '<div class="tbar"><div class="clock" id="clk"><i id="bar"></i></div><span class="secs" id="secs">' + TIME + "</span></div>" +
        '<div class="qcard"><p class="q">' + esc(q.q) + '</p></div><div class="answers" id="ans">' +
        q.opts.map((o, j) => '<button data-k="' + j + '"' + (cpuTurn ? " disabled" : "") + "><i>" + "ABCD"[j] + "</i><span>" + esc(o) + "</span></button>").join("") + "</div>" +
        '<p class="nl-res" id="res" role="status"></p></div>';
      const $ = s => el.querySelector(s), secs = $("#secs"), clk = $("#clk");
      keep(!cpuTurn);
      const answer_ = j => {
        if(done) return; done = true; stop();
        const right = j >= 0 && q.opts[j] === q.a;
        el.querySelectorAll("#ans button").forEach((b, x) => { b.disabled = true; if(q.opts[x] === q.a) b.classList.add("right"); else if(x === j) b.classList.add("wrong"); });
        answer(G, right);
        keep(false);
        $("#res").innerHTML = (right ? T("Right!", "Goed!") : j < 0 ? T("Too late.", "Te laat.") : T("Wrong.", "Fout.")) + (right ? "" : " " + T("It’s ", "Het is ") + "<b>" + esc(q.a) + "</b>.");
        $("#res").className = "nl-res " + (right ? "ok" : "bad");
        if(right){ D.sfx.good(); D.fx.buzz(10); } else { D.sfx.bad(); D.fx.buzz([30, 40, 30]); }
        const b = el.querySelector(".nl-board"); if(b) b.outerHTML = board();
        later(turn, right ? 1100 : 1700);
      };
      el.querySelectorAll("#ans button").forEach(b => b.onclick = () => answer_(+b.dataset.k));
      timer = D.clock(TIME * 1000, () => { if(live) answer_(-1); }, { bar: $("#bar"), tick: left => {
        if(left >= TIME) return;
        secs.textContent = Math.max(0, left);
        if(left <= 3){ clk.classList.add("low"); secs.className = "secs low"; }
      } });
      if(cpuTurn){
        const p = CPU[G.vs.cpu || "county"][0], right = Math.random() < p, wrong = q.opts.map((o, j) => j).filter(j => q.opts[j] !== q.a);
        later(() => answer_(right ? q.opts.indexOf(q.a) : wrong[Math.floor(Math.random() * wrong.length)]), 1400 + Math.random() * 2000);
      }
    }
    function end(){
      stop();
      /* over: nothing left to carry on, before the one log to BALL */
      D.friends.liveClear("nleng");
      const prog = finish(G, players), mk = players.indexOf(me), res = G.win === -1 ? 0 : G.win === mk ? 1 : -1;
      const head = T(SIDES[G.sides[0]][2], SIDES[G.sides[0]][3]) + " " + G.sc[0] + "–" + G.sc[1] + " " + T(SIDES[G.sides[1]][2], SIDES[G.sides[1]][3]);
      const verdict = G.win === -1 ? T("All square. A draw.", "Gelijk. Niemand wint.") : players[G.win] == null ? T("The computer wins it for ", "De computer wint het voor ") + sideName(G.sides[G.win]) + "." : esc(who(G.win)) + T(" wins it for ", " wint het voor ") + sideName(G.sides[G.win]) + "!";
      const line = T("DART · Netherlands v England\n", "DART · Nederland – Engeland\n") + head + "\n" + [0, 1].map(k => (G.sides[k] === "NED" ? "🟧 " : "⬜ ") + G.marks[k].map(m => m ? "✅" : "❌").join("")).join("\n");
      el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>" + NAME() + "</b><span></span></div>" + '<div class="g-body end nl">' +
        '<p class="lbl">' + T("Full time", "Afgelopen") + '</p><p class="verdict">' + verdict + "</p>" + board() +
        '<div class="prog-slot"></div><p class="dy-line gline">' + esc(line).replace(/\n/g, "<br>") + '</p><button class="go" id="share">' + T("Share", "Delen") + "</button>" +
        '<div class="row"><button class="go ghost" id="again">' + T("Rematch", "Revanche") + '</button><button class="go ghost" id="setup">' + T("Change sides", "Andere kant") + "</button></div></div>";
      const btn = el.querySelector("#share");
      const pic = D.card.ready(() => D.card.nleng({ sides: G.sides.map(s => T(SIDES[s][2], SIDES[s][3])), codes: G.sides, names: [who(0), who(1)], sc: G.sc, marks: G.marks, verdict: verdict.replace(/<[^>]+>/g, "") }));
      btn.onclick = () => { D.ball.event("share", { game: "nleng" }); D.card.share(pic, line, btn, NAME(), "dart-nleng.png"); };
      el.querySelector("#again").onclick = () => kick();
      el.querySelector("#setup").onclick = () => { side = other(side); setup(); };
      const slot = el.querySelector(".prog-slot");
      if(prog) D.progress.render(slot, prog, 700, { party: false }); else slot.remove();
      /* confetti only when the phone's owner wins */
      if(res === 1){ D.sfx.good(); later(() => D.fx.party(), 300); } else if(res === -1) D.sfx.bad();
      D.fx.stagger(el.querySelector(".g-body"), ".verdict, .nl-board, .dy-line, #share, .row", 0);
    }
    /* a duel left behind by a reload: the score as it stood, then carry on or a new one */
    function offer(k){
      const g = k.G, F = D.friends;
      G = g; Q = k.Q; players = k.players;
      F.offer(el, { top: '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>" + NAME() + "</b><span></span></div>" + D.band("nleng-head"),
        board: F.liveBoard([0, 1].map(i => ({ n: T(SIDES[g.sides[i]][2], SIDES[g.sides[i]][3]) + " · " + who(i), pc: i ? "var(--p1)" : "var(--p0)", big: g.sc[i], s: g.marks[i].map(m => m ? "✓" : "✗").join(" ") || T("no question yet", "nog geen vraag") }))),
        lead: g.done ? T("Full time. The result is waiting.", "Afgelopen. De uitslag wacht.") : (g.asked[0] >= EACH && g.asked[1] >= EACH ? T("Sudden death", "Sudden death") : T("Question " + (Math.min(g.asked[0], g.asked[1]) + 1) + " of " + EACH, "Vraag " + (Math.min(g.asked[0], g.asked[1]) + 1) + " van " + EACH)) + " · " + esc(who(g.turn)) + T(" to answer", " is aan de beurt"),
        note: k.open ? F.tooLate() : "",
        carry: () => {
          if(!live) return;
          D.ball.event("game_resume", { game: "nleng", cpu: players[1] == null });
          /* a person's question open at the reload: too late */
          if(k.open && !G.done){ answer(G, false); keep(false); }
          turn();
        },
        fresh: () => { F.liveClear("nleng"); G = null; setup(); } });
    }
    return () => { live = false; stop(); };
  };

  function cardText(){ const v = mine(D.store.me); return v.w + v.l + v.d ? T(v.w + " won · " + v.l + " lost", v.w + " gewonnen · " + v.l + " verloren") : ""; }
  D.nleng.ICON = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="16" r="6.5"/><circle cx="22" cy="16" r="6.5"/><path d="M22 9.5v13M15.5 16h13"/></svg>';
  Object.assign(D.nleng, { KEY, EACH, MAXQ, TIME, CPU, SIDES, create, answer, decided, xpOf, finish, sideOf, natsOf, made, deck, useDarters, loadDarters, readAll, mine, cardText, rules });
})(window.DART);

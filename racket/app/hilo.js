/* Higher or Lower (round 6), on BALL's. Two cards: the top one shows its number, the bottom one hides it. More or
   fewer (later or earlier, older or younger)? Right and the bottom card moves up and a new one comes; wrong and the run
   is over. A solo streak, the best kept per player.

   The cards are the question bank's number rows that make a fair pair (app/data/hilo.json, _tools/hilo-build.js, the
   log in _data/hilo-check.md): 72 of them in seven sets of the same kind of number (years, major titles, other titles
   and medals, matches in a row, ages, head to heads, defeats). A run stays in one set for up to five calls, then moves
   to another (a new top card), so a comparison is always like with like. Two cards with the same number never meet.
   Each card's number is read from its bank row, so the bank's checks are the cards' checks.

   WITH FRIENDS (round 7, #hilo-friends): 2 to 4 on one phone take calls in turn from the same deck, the "Phone to …"
   screen between turns. Each call is a fresh pair nobody has seen, and the hidden card moves up whether the call was
   right or not. A round is a call each; a wrong call puts you out at the end of the round, unless everyone in that
   round was wrong (then all stay in, so whoever calls first is never out before the others have had their go). The
   last one in wins; if the deck runs out, the most right calls (a tie is shared). Why this and not a run each, longest
   wins: a run each on one deck lets the later players watch the earlier ones' cards (or, on different cards, plays
   the luck of the deck), and the others sit and wait through each run; in turn, everyone is on every card's edge.
   Saved after every call under racket.live's "hilo" (app/store.js R.live, a day, phone only), offered again with
   "Carry on".

   Saved: racket.hilo { "0": { best, plays, fw, t } } (sync: the higher best, the higher plays, the higher fw: games
   won with friends, round 7; a friends' game isn't a run, so it leaves best and plays alone). BALL: id "hilo",
   R.ball.XP.hilo (10 + 6 a right call, at most 150) alone, mode "solo"; with friends mode "friends", vs, won or
   result "D", R.ball.XP.hiloVs (10 + 6 a right call + 30 for the win or 10 shared, at most 150), only player 0's
   result reaching BALL (R.ball.log), every player's XP on the phone. */
(function(R){
  const T = R.T, KEY = "racket.hilo", STEPS = 5;
  let D = null, loading = null;
  function load(){
    if(D) return Promise.resolve(D);
    return loading = loading || fetch("app/data/hilo.json", { cache: "no-cache" }).then(r => { if(!r.ok) throw new Error("hilo"); return r.json(); }).then(j => {
      D = { sets: j.sets, set: new Map(j.sets.map(s => [s.id, s])), cards: j.cards, card: new Map(j.cards.map(c => [c.id, c])) };
      return D;
    }).catch(e => { loading = null; throw e; });
  }
  const shuffle = (a, rnd) => R.qs.shuffle(a, rnd);

  /* ---------- a run (no DOM: _tests/round6-test.js) ---------- */
  /* a new set: its cards shuffled, the first on top, the next one with another number below */
  function enter(g, rnd){
    /* a set with two cards left (and two numbers), not the one just played when there is another */
    const left = s => D.cards.filter(c => c.set === s.id && !g.used.includes(c.id));
    const can = D.sets.filter(s => new Set(left(s).map(c => c.v)).size >= 2);
    const sets = can.length > 1 ? can.filter(s => s.id !== g.set) : can;
    if(!sets.length){ g.done = true; g.how = "all"; return false; }
    const s = sets[Math.floor(rnd() * sets.length)];
    g.set = s.id; g.inSet = 0; g.setsDone.push(s.id);
    g.deck = shuffle(D.cards.filter(c => c.set === s.id && !g.used.includes(c.id)), rnd);
    g.top = g.deck.shift(); g.used.push(g.top.id);
    return deal(g, rnd);
  }
  /* the next bottom card: one not used, with a number other than the top's; none left, a new set */
  function deal(g, rnd){
    const k = g.deck.findIndex(c => c.v !== g.top.v);
    if(k < 0 || g.inSet >= STEPS) return enter(g, rnd);
    g.next = g.deck.splice(k, 1)[0]; g.used.push(g.next.id);
    return true;
  }
  function create(rnd){
    rnd = rnd || Math.random;
    const g = { rnd, streak: 0, used: [], setsDone: [], set: null, top: null, next: null, deck: [], inSet: 0, done: false, how: null, last: null };
    enter(g, rnd);
    return g;
  }
  /* the call: "up" (more, later, older) or "down" */
  function call(g, dir){
    if(g.done) return { kind: "done" };
    const a = g.top, b = g.next, ok = dir === "up" ? b.v > a.v : b.v < a.v;
    g.last = { a, b, dir, ok };
    if(!ok){ g.done = true; g.how = "wrong"; return { kind: "wrong", a, b }; }
    g.streak++; g.inSet++;
    g.top = b; g.next = null;
    const moved = g.inSet >= STEPS;
    deal(g, g.rnd);
    return { kind: "right", a, b, newSet: moved || g.top !== b };
  }

  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch(e){ return {}; } };
  const best = p => { const v = read()[p == null ? R.store.me : p]; return v ? { best: v.best | 0, plays: v.plays | 0, fw: v.fw | 0 } : { best: 0, plays: 0, fw: 0 }; };
  function finish(g, p){
    if(g.logged) return g.res;
    if(p == null) p = R.store.me;
    const all = read(), v = Object.assign({ best: 0, plays: 0 }, all[p]), prev = v.best | 0;
    v.best = Math.max(prev, g.streak); v.plays = (v.plays | 0) + 1; v.t = Date.now(); all[p] = v;
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e){}
    g.logged = true;
    g.res = { streak: g.streak, best: v.best, prev, xp: R.ball.XP.hilo(g.streak) };
    R.ball.log("hilo", { score: g.streak, max: 0, mode: "solo", xp: g.res.xp, id: "hilo-" + Date.now().toString(36), detail: { set: g.set, how: g.how },
      label: "Higher or Lower · a run of " + g.streak }, p);
    R.ball.event("game_finish", { game: "hilo", streak: g.streak, how: g.how });
    return g.res;
  }

  /* ---------- with friends (round 7; no DOM: _tests/round7-test.js) ---------- */
  /* a game for players (this phone's indexes, 2 to 4) on one deck: inRound who started this round, round who is still
     to call in it, wrong who called wrong in it */
  function party(players, rnd){
    const g = create(rnd);
    return { g, players: players.slice(), out: players.map(() => false), right: players.map(() => 0), calls: players.map(() => 0),
      turn: 0, round: players.map((p, i) => i), inRound: players.map((p, i) => i), wrong: [], rounds: 1, done: false, win: null, how: null, last: null };
  }
  const still = e => e.players.map((p, i) => i).filter(i => !e.out[i]);
  /* the end of a round: the wrong ones out, unless everyone in it was wrong */
  function settle(e){
    if(e.wrong.length < e.inRound.length) e.wrong.forEach(i => e.out[i] = true);
    e.wrong = [];
    const a = still(e);
    if(a.length <= 1){ e.done = true; e.win = a.length ? a[0] : null; e.how = "last"; return; }
    e.rounds++; e.round = a.slice(); e.inRound = a.slice();
  }
  /* the deck ran out: the round settled as it stands, then the most right calls among those still in (a tie: shared) */
  function deckOut(e){
    if(e.wrong.length && e.wrong.length < e.inRound.length - e.round.length) e.wrong.forEach(i => e.out[i] = true);
    const a = still(e), top = Math.max(...a.map(i => e.right[i])), w = a.filter(i => e.right[i] === top);
    e.done = true; e.how = "all"; e.win = w.length === 1 ? w[0] : null; e.tie = w;
  }
  function partyCall(e, dir){
    if(e.done) return { kind: "done" };
    const g = e.g, a = g.top, b = g.next, ok = dir === "up" ? b.v > a.v : b.v < a.v, who = e.turn;
    e.calls[who]++; if(ok) e.right[who]++; else e.wrong.push(who);
    e.last = { who, a, b, dir, ok };
    /* the hidden card moves up either way, and the deck goes on (a new set after five calls) */
    g.inSet++; g.top = b; g.next = null;
    deal(g, g.rnd);
    e.round.shift();
    if(g.done) deckOut(e);
    else if(!e.round.length) settle(e);
    if(!e.done) e.turn = e.round[0];
    return { kind: ok ? "right" : "wrong", a, b, who, ok };
  }
  /* who shares a win when the deck ran out (the tied), else nobody */
  const shared = e => e.done && e.win == null ? (e.tie || still(e)) : [];
  /* the end, logged once: every player's XP on the phone, BALL hears player 0 (R.ball.log) */
  function partyFinish(e){
    if(e.logged) return e.res;
    e.logged = true;
    const all = read(), id = e.gid || "hilo-f-" + Date.now().toString(36), n = e.players.length, nm = i => R.store.players[e.players[i]] || "?";
    if(e.win != null){ const p = e.players[e.win], v = all[p] || { best: 0, plays: 0 }; v.fw = (v.fw | 0) + 1; v.t = Date.now(); all[p] = v; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e2){} }
    const tie = shared(e);
    e.players.forEach((p, i) => {
      const won = e.win === i, res = won ? "W" : tie.includes(i) ? "D" : "L";
      R.ball.log("hilo", { score: e.right[i], max: e.calls[i], won, result: res, vs: true, mode: "friends", xp: R.ball.XP.hiloVs(e.right[i], won ? true : res === "D" ? null : false), id,
        detail: { vs: n === 2 ? nm(1 - i) : n - 1 + " friends", players: n, calls: e.calls[i], rounds: e.rounds, how: e.how },
        label: ("Higher or Lower with friends · " + (won ? "Won" : res === "D" ? "Shared" : "Out") + " · " + e.right[i] + " right").slice(0, 80) }, p);
    });
    R.ball.event("game_finish", { game: "hilo", mode: "friends", players: n, rounds: e.rounds, how: e.how });
    return e.res = { win: e.win, tie };
  }
  /* the save: the cards by id */
  const ids = a => a.map(c => c.id);
  function pack(e){
    const g = e.g;
    return { gid: e.gid, players: e.players, out: e.out, right: e.right, calls: e.calls, turn: e.turn, round: e.round, inRound: e.inRound, wrong: e.wrong, rounds: e.rounds, done: e.done, win: e.win, how: e.how, tie: e.tie || null,
      last: e.last ? { who: e.last.who, a: e.last.a.id, b: e.last.b.id, dir: e.last.dir, ok: e.last.ok } : null,
      g: { used: g.used, setsDone: g.setsDone, set: g.set, top: g.top && g.top.id, next: g.next && g.next.id, deck: ids(g.deck), inSet: g.inSet, done: g.done, how: g.how } };
  }
  function unpack(v, rnd){
    const C = id => D.card.get(id);
    if(!v || !v.g || !Array.isArray(v.players) || !C(v.g.top) || (!v.done && !C(v.g.next))) return null;
    const g = { rnd: rnd || Math.random, streak: 0, used: v.g.used.slice(), setsDone: v.g.setsDone.slice(), set: v.g.set, top: C(v.g.top), next: C(v.g.next) || null,
      deck: v.g.deck.map(C).filter(Boolean), inSet: v.g.inSet, done: !!v.g.done, how: v.g.how, last: null };
    const e = Object.assign({}, v, { g });
    e.last = v.last && C(v.last.a) && C(v.last.b) ? Object.assign({}, v.last, { a: C(v.last.a), b: C(v.last.b) }) : null;
    return e;
  }

  R.hiloR = { KEY, STEPS, load, create, call, finish, best, read, party, partyCall, partyFinish, still, shared, pack, unpack, get data(){ return D; } };

  /* ---------- the screen ---------- */
  const esc = s => R.esc(s);
  R.hilo = function(el){
    let alive = true, g = null, busy = false, F = null, pickP = null, holder = null, news = "";
    const later = (f, ms) => setTimeout(() => { if(alive) f(); }, ms);
    const sub = location.hash.slice(1).split("-")[1] || "", nm = i => R.store.players[i] || "?";
    const bar = ctx => R.glow() + '<div class="g-top hs-gbar"><a class="back hs-back" href="#play" aria-label="Menu">' + R.chev + '</a><b class="hs-gtitle long">' + T("Higher or Lower", "Hoger of lager") + (ctx ? '<small class="hs-gctx">' + ctx + "</small>" : "") + "</b><span></span></div>";
    el.innerHTML = bar(T("Loading", "Laden")) + '<div class="g-body">' + R.skel("daily", T("Shuffling the cards…", "De kaarten schudden…")) + "</div>";
    load().then(() => { if(alive) sub === "friends" ? fsetup() : intro(); }).catch(() => { if(alive) el.querySelector(".g-body").innerHTML = '<p class="empty hs-card quiet">' + T("The cards won’t load. Try again in a moment.", "De kaarten laden niet. Probeer het zo nog eens.") + "</p>"; });

    function intro(){
      const b = best(), sv = saved();
      el.innerHTML = bar(T("A run", "Een reeks")) + '<div class="g-body hl">' +
        '<div class="m-head hs-photo">' + R.photo("daily-head", "a-ball") + '<h1 class="g-h">' + T("Higher or Lower", "Hoger of lager") + "</h1><p>" + T("One number shown, one hidden. <b>More or fewer?</b> Keep calling it right; one wrong call ends the run.", "Eén getal zichtbaar, één verborgen. <b>Meer of minder?</b> Blijf goed kiezen; één verkeerde keuze en de reeks is voorbij.") + "</p></div>" +
        '<div class="facts"><div><b>' + b.best + "</b><span>" + T("best run", "beste reeks") + "</span></div><div><b>" + b.plays + "</b><span>" + T("runs", "reeksen") + "</span></div><div><b>" + D.cards.length + "</b><span>" + T("cards", "kaarten") + "</span></div></div>" +
        (sv ? waiting(sv) : "") +
        /* round 7: the friends' game, as the Top 10s' One name each card */
        '<a class="gr-day hs-card ls-each-card hl-fr-card" href="#hilo-friends"><span class="ls-ico" aria-hidden="true">1·2·3</span><span><small>' + T("With friends", "Met vrienden") + "</small><b>" + T("Higher or Lower with friends", "Hoger of lager met vrienden") + "</b><em>" + T("2 to 4 on one phone. A wrong call and you’re out.", "2 tot 4 op één telefoon. Eén verkeerde keuze en je ligt eruit.") + '</em></span><i class="gp-go">›</i></a>' +
        '<div class="hs-rows m-how"><button class="hs-row" id="how" type="button"><span>' + T("How to play", "Zo speel je") + "<small>" + T("The sets, the run and where the numbers come from", "De sets, de reeks en waar de getallen vandaan komen") + "</small></span></button></div>" +
        '<div class="hs-sticky"><button class="go hs-btn" id="go">' + T("Start a run", "Begin een reeks") + "</button></div></div>";
      el.querySelector("#go").onclick = () => { R.sfx.unlock(); g = create(); R.ball.event("game_start", { game: "hilo" }); draw(); };
      el.querySelector("#how").onclick = howSheet;
      if(sv) el.querySelector("#carry").onclick = () => { R.sfx.unlock(); resume(sv); };
      R.fx.stagger(el.querySelector(".g-body"), ".m-head, .facts, .m-live, .hl-fr-card, .m-how", 0);
    }
    const howSheet = () => R.sheet("<h2>" + T("Higher or Lower", "Hoger of lager") + '</h2><div class="how">' + R.howHilo().map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>", "howsheet");
    const card = (c, shown, cls) => '<div class="hl-card hs-card' + (cls ? " " + cls : "") + '"><p>' + esc(R.L(c.t)) + '</p><b class="hl-v">' + (shown ? c.v : "?") + "</b></div>";
    function draw(){
      if(g.done) return end();
      const s = D.set.get(g.set);
      busy = false;
      el.innerHTML = bar(T("Run: ", "Reeks: ") + g.streak) + '<div class="g-body hl">' +
        '<p class="hl-set"><span class="hs-pill">' + esc(R.L(s.t)) + '</span><b class="hl-run">' + g.streak + "</b></p>" +
        card(g.top, true, "top") + '<p class="hl-q">' + esc(R.L(s.up)) + T(" or ", " of ") + esc(R.L(s.down)).toLowerCase() + "?</p>" + card(g.next, false, "next") +
        '<div class="hl-btns"><button class="go hs-btn" id="up" type="button"><i aria-hidden="true">▲</i>' + esc(R.L(s.up)) + '</button><button class="go hs-btn" id="down" type="button"><i aria-hidden="true">▼</i>' + esc(R.L(s.down)) + "</button></div></div>";
      el.querySelector("#up").onclick = () => go("up");
      el.querySelector("#down").onclick = () => go("down");
    }
    function go(dir){
      if(busy) return; busy = true;
      const r = call(g, dir), nx = el.querySelector(".hl-card.next");
      el.querySelectorAll(".hl-btns button").forEach(b => b.disabled = true);
      if(nx){ nx.classList.add(r.kind === "right" ? "ok" : "no"); nx.querySelector(".hl-v").textContent = r.b.v; }
      if(r.kind === "right"){ R.sfx.good(); R.fx.buzz(10); later(draw, 900); }
      else { R.sfx.bad(); R.fx.buzz([30, 40, 30]); later(end, 1300); }
    }
    function end(){
      const res = finish(g), l = g.last;
      el.innerHTML = bar(T("Run over", "Reeks voorbij")) + '<div class="g-body end hl">' +
        '<div class="dq-res ' + (res.streak > res.prev ? "ok" : "no") + '"><b>' + T("A run of ", "Een reeks van ") + res.streak + "</b><span>" + (g.how === "all" ? T("Every card in the deck!", "Alle kaarten van het spel!") : res.streak > res.prev ? T("A new best.", "Een nieuw record.") : T("Your best: ", "Je beste: ") + res.best + ".") + "</span></div>" +
        (l && !l.ok ? '<p class="hs-meta hl-why">' + T("It was the other way:", "Het was andersom:") + "</p>" + card(l.a, true, "top") + card(l.b, true, "no") : "") +
        '<div class="end-go">' + R.share.button(true) + '<button class="go hs-btn dark" id="again">' + T("Another run", "Nog een reeks") + '</button><a class="go ghost hs-btn quiet" href="#play">Menu</a></div></div>';
      R.share.wire(el.querySelector(".share-btn"), () => R.share.hilo(res));
      el.querySelector("#again").onclick = () => { R.sfx.pock(0.8); g = create(); R.ball.event("game_start", { game: "hilo" }); draw(); };
      if(res.streak > res.prev && res.streak >= 5){ R.sfx.applause(1); later(() => R.fx.party(), 250); } else R.sfx.aww();
      R.fx.stagger(el.querySelector(".g-body"), ".dq-res, .hl-why, .hl-card, .end-go", 0);
    }

    /* ---------- with friends (round 7) ---------- */
    function saved(){
      const v = R.live.get("hilo");
      return v && v.gid && R.live.players(v.players) && unpack(v) ? v : null;
    }
    const fsave = () => R.live.put("hilo", pack(F));
    const waiting = v => R.live.card(v.players.map(i => esc(nm(i))).join(", ") + " · " + T("round ", "ronde ") + v.rounds);
    function resume(v){
      F = unpack(v); holder = null; news = "";
      /* a game on again: a level-up card waits for its end, as after game_start (no second start for BALL) */
      if(R.prog && R.prog.hold) R.prog.hold(true);
      fcover();
    }
    function fsetup(){
      F = null;
      const P = R.store.players, sv = saved();
      if(!pickP) pickP = P.map((p, i) => i).slice(0, 4);
      pickP = pickP.filter(i => i < P.length);
      el.innerHTML = bar(T("With friends", "Met vrienden")) + '<div class="g-body hl">' +
        '<div class="ls-card hs-card"><small>' + T("With friends, one phone", "Met vrienden, één telefoon") + "</small><h1>" + T("Higher or Lower", "Hoger of lager") + "</h1><p>" +
          T("Calls in turn from one deck, the phone passed each time. A wrong call and you’re out, unless everyone that round was wrong. The last one in wins.", "Om de beurt een keuze uit één stapel, de telefoon gaat steeds door. Eén verkeerde keuze en je ligt eruit, tenzij die ronde iedereen fout zat. Wie overblijft wint.") + "</p></div>" +
        (sv ? waiting(sv) : "") +
        '<h2 class="sub-h">' + T("Who’s playing? (2 to 4)", "Wie spelen er? (2 tot 4)") + '</h2><div class="players fr ls-who">' + P.map((p, i) => '<button data-i="' + i + '"' + (pickP.includes(i) ? ' class="on"' : "") + ">" + R.av(i) + "<b>" + esc(p) + "</b><span>" + (pickP.includes(i) ? T("in", "doet mee") : T("out", "niet")) + "</span></button>").join("") + "</div>" +
        (P.length < R.store.MAX ? '<div id="addp"></div>' : "") +
        '<div class="hs-rows m-how"><button class="hs-row" id="how" type="button"><span>' + T("How to play", "Zo speel je") + "<small>" + T("Calls in turn, rounds, out and the winner", "Om de beurt, rondes, eruit en de winnaar") + "</small></span></button></div>" +
        '<div class="hs-sticky"><p class="count" id="cnt">' + (pickP.length < 2 ? T("Two players at least.", "Minstens twee spelers.") : "") + '</p><button class="go hs-btn" id="go">' + T("Start", "Beginnen") + "</button></div></div>";
      el.querySelectorAll(".ls-who button").forEach(b => b.onclick = () => {
        const i = +b.dataset.i;
        if(pickP.includes(i)) pickP = pickP.filter(x => x !== i);
        else if(pickP.length < 4) pickP = pickP.concat(i).sort((a, c) => a - c);
        else { R.fx.buzz(20); const c = el.querySelector("#cnt"); if(c) c.textContent = T("Four at most: take someone out first.", "Hooguit vier: haal eerst iemand eruit."); return; }
        R.sfx.tick(); fsetup();
      });
      const add = el.querySelector("#addp");
      if(add) R.addForm(add, T("Add a friend", "Voeg een vriend toe"), i => { if(pickP.length < 4) pickP = pickP.concat(i); fsetup(); });
      el.querySelector("#how").onclick = howSheet;
      if(sv) el.querySelector("#carry").onclick = () => { R.sfx.unlock(); resume(sv); };
      const go = el.querySelector("#go");
      go.disabled = pickP.length < 2;
      go.onclick = () => {
        R.sfx.unlock();
        F = party(pickP); F.gid = "hilo-f-" + Date.now().toString(36); holder = null; news = "";
        R.ball.event("game_start", { game: "hilo", mode: "friends", n: pickP.length });
        fcover();
      };
      R.fx.stagger(el.querySelector(".g-body"), ".ls-card, .m-live, .sub-h, .ls-who, #addp, .m-how", 0);
    }
    /* everyone: right calls so far, whose turn (white), wrong this round (it may still be saved), out */
    const standing = () => '<div class="ls-ppl hl-ppl">' + F.players.map((p, i) => '<span class="hs-pill' + (F.out[i] ? " out" : F.wrong.includes(i) ? " no" : !F.done && i === F.turn ? " white" : F.done && i === F.win ? " white" : "") + '">' + R.av(p) + esc(nm(p)) + " <em>" + F.right[i] + "</em></span>").join("") + "</div>";
    function lastSay(){
      const l = F.last; if(!l) return "";
      const s = D.set.get(l.a.set), w = l.dir === "up" ? s.up : s.down;
      return '<p class="gr-last p' + (F.players[l.who] % 3) + '">' + esc(nm(F.players[l.who])) + T(" said ", " zei ") + "<b>" + esc(R.L(w)).toLowerCase() + "</b>: " + (l.ok ? T("right", "goed") : T("wrong", "fout")) + " (" + l.a.v + " → " + l.b.v + ")." + (news ? " " + news : "") + "</p>";
    }
    /* the pass: the phone to whoever calls next (their card shows when they tap) */
    function fcover(){
      if(F.done) return fend();
      fsave();
      const p = F.players[F.turn];
      if(holder === p) return fcall();
      el.innerHTML = bar(T("Round ", "Ronde ") + F.rounds) + '<div class="g-body hl">' + standing() + lastSay() +
        '<div class="dd-pass hs-card"><p class="pass">' + T("Phone to ", "Telefoon naar ") + "<b>" + esc(nm(p)) + "</b></p><p class=\"hint\">" +
          T("One call. Wrong and you’re out at the end of the round, unless everyone this round is wrong.", "Eén keuze. Fout en je ligt eruit aan het eind van de ronde, tenzij iedereen deze ronde fout zit.") + "</p>" +
        '<button class="go hs-btn" id="ready">' + R.av(p) + T("I’m ready", "Ik ben er klaar voor") + "</button></div></div>";
      R.sfx.tick(); R.fx.buzz(10);
      el.querySelector("#ready").onclick = () => { holder = p; R.sfx.tick(); fcall(); };
    }
    function fcall(){
      const s = D.set.get(F.g.set), p = F.players[F.turn];
      busy = false;
      el.innerHTML = bar(T("Round ", "Ronde ") + F.rounds) + '<div class="g-body hl">' + standing() +
        '<p class="hl-set"><span class="hs-pill">' + esc(R.L(s.t)) + '</span><span class="hl-who">' + R.av(p) + esc(nm(p)) + "</span></p>" +
        card(F.g.top, true, "top") + '<p class="hl-q">' + esc(R.L(s.up)) + T(" or ", " of ") + esc(R.L(s.down)).toLowerCase() + "?</p>" + card(F.g.next, false, "next") +
        '<div class="hl-btns"><button class="go hs-btn" id="up" type="button"><i aria-hidden="true">▲</i>' + esc(R.L(s.up)) + '</button><button class="go hs-btn" id="down" type="button"><i aria-hidden="true">▼</i>' + esc(R.L(s.down)) + "</button></div></div>";
      el.querySelector("#up").onclick = () => fgo("up");
      el.querySelector("#down").onclick = () => fgo("down");
    }
    function fgo(dir){
      if(busy) return; busy = true;
      const out0 = F.out.slice(), r0 = F.rounds, inRound = F.inRound.length, wrong0 = F.wrong.length;
      const r = partyCall(F, dir), nx = el.querySelector(".hl-card.next");
      /* saved before the reveal: a reload now can't take the call back */
      fsave();
      const gone = F.out.map((o, k) => o && !out0[k] ? esc(nm(F.players[k])) : null).filter(Boolean);
      news = gone.length ? gone.join(T(" and ", " en ")) + (gone.length > 1 ? T(" are out.", " liggen eruit.") : T(" is out.", " ligt eruit.")) :
        F.rounds > r0 && wrong0 + (r.ok ? 0 : 1) === inRound ? T("Everyone wrong this round: all still in.", "Deze ronde zat iedereen fout: iedereen blijft erin.") : "";
      el.querySelectorAll(".hl-btns button").forEach(b => b.disabled = true);
      if(nx){ nx.classList.add(r.ok ? "ok" : "no"); nx.querySelector(".hl-v").textContent = r.b.v; }
      if(r.ok){ R.sfx.good(); R.fx.buzz(10); } else { R.sfx.bad(); R.fx.buzz([30, 40, 30]); }
      later(fcover, r.ok ? 1000 : 1400);
    }
    function fend(){
      /* the save goes in the same moment BALL hears it: a reload after this can't log it again */
      R.live.drop("hilo");
      const res = partyFinish(F), w = F.win, l = F.last;
      el.innerHTML = bar(T("Full time", "Afgelopen")) + '<div class="g-body end hl">' +
        '<h1 class="verdict">' + (w != null ? esc(nm(F.players[w])) + T(" wins", " wint") : T("Shared", "Gedeeld")) + "</h1>" +
        '<p class="hs-meta m-say">' + (F.how === "all" ? T("The deck ran out: the most right calls.", "De kaarten zijn op: de meeste goede keuzes.") : T("The last one in.", "Als laatste over.")) + " " +
          F.rounds + (F.rounds === 1 ? T(" round", " ronde") : T(" rounds", " rondes")) + ".</p>" + standing() +
        (l ? '<p class="hs-meta hl-why">' + T("The last call:", "De laatste keuze:") + "</p>" + card(l.a, true, "top") + card(l.b, true, l.ok ? "ok" : "no") : "") +
        '<div class="end-go"><button class="go hs-btn" id="again">' + T("Another game", "Nog een spel") + '</button><a class="go ghost hs-btn dark" href="#play">Menu</a></div></div>';
      el.querySelector("#again").onclick = () => { R.sfx.pock(0.8); pickP = F.players.slice(); F = party(pickP); F.gid = "hilo-f-" + Date.now().toString(36); holder = null; news = ""; R.ball.event("game_start", { game: "hilo", mode: "friends", n: pickP.length }); fcover(); };
      R.sfx.applause(1.1); later(() => R.fx.party(), 300);
      R.fx.stagger(el.querySelector(".g-body"), ".verdict, .m-say, .hl-ppl, .hl-why, .hl-card, .end-go", 0);
      return res;
    }
    return () => { alive = false; };
  };

  R.howHilo = () => [[T("The call", "De keuze"), T("The top card shows its number, the bottom one hides it. Is the hidden number more or fewer (later or earlier, older or younger)? Right, and the hidden card moves up.", "De bovenste kaart toont zijn getal, de onderste verbergt het. Is het verborgen getal meer of minder (later of eerder, ouder of jonger)? Goed, en de verborgen kaart schuift omhoog.")],
    [T("The run", "De reeks"), T("Every right call adds one. One wrong call ends it. Your best run stays on Me.", "Elke goede keuze telt één op. Eén verkeerde en hij is voorbij. Je beste reeks blijft staan.")],
    [T("Like with like", "Appels met appels"), T("The cards come in sets: years, major titles, other titles and medals, matches in a row, ages, head to heads, defeats. After five calls a new set starts with a new top card.", "De kaarten komen in sets: jaartallen, majortitels, andere titels en medailles, partijen op rij, leeftijden, onderlinge duels, nederlagen. Na vijf keuzes begint een nieuwe set met een nieuwe bovenste kaart.")],
    [T("The numbers", "De getallen"), T("Each card is an answer from the quiz’s question bank, checked against its source. Two cards with the same number never meet.", "Elke kaart is een antwoord uit de vragenbank van de quiz, nagelezen tegen de bron. Twee kaarten met hetzelfde getal komen nooit tegen elkaar.")],
    [T("With friends", "Met vrienden"), T("Two to four on one phone take calls in turn from the same deck, the phone passed each time; right or wrong, the hidden card moves up for the next one. A round is a call each: a wrong call puts you out at its end, unless everyone that round was wrong. The last one in wins; if the deck runs out, the most right calls.", "Twee tot vier op één telefoon kiezen om de beurt uit dezelfde stapel, de telefoon gaat steeds door; goed of fout, de verborgen kaart schuift omhoog voor de volgende. Een ronde is een keuze per speler: een verkeerde keuze en je ligt eruit aan het eind ervan, tenzij die ronde iedereen fout zat. Wie overblijft wint; zijn de kaarten op, dan wie de meeste goede keuzes had.")]];
})(window.RACKET);

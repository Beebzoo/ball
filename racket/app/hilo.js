/* Higher or Lower (round 6), on BALL's. Two cards: the top one shows its number, the bottom one hides it. More or
   fewer (later or earlier, older or younger)? Right and the bottom card moves up and a new one comes; wrong and the run
   is over. A solo streak, the best kept per player.

   The cards are the question bank's number rows that make a fair pair (app/data/hilo.json, _tools/hilo-build.js, the
   log in _data/hilo-check.md): 72 of them in seven sets of the same kind of number (years, major titles, other titles
   and medals, matches in a row, ages, head to heads, defeats). A run stays in one set for up to five calls, then moves
   to another (a new top card), so a comparison is always like with like. Two cards with the same number never meet.
   Each card's number is read from its bank row, so the bank's checks are the cards' checks.

   Saved: racket.hilo { "0": { best, plays, t } } (sync: the higher best, the higher plays). BALL: id "hilo",
   R.ball.XP.hilo (10 + 6 a right call, at most 150). */
(function(R){
  const T = R.T, KEY = "racket.hilo", STEPS = 5;
  let D = null, loading = null;
  function load(){
    if(D) return Promise.resolve(D);
    return loading = loading || fetch("app/data/hilo.json", { cache: "no-cache" }).then(r => { if(!r.ok) throw new Error("hilo"); return r.json(); }).then(j => {
      D = { sets: j.sets, set: new Map(j.sets.map(s => [s.id, s])), cards: j.cards };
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
  const best = p => { const v = read()[p == null ? R.store.me : p]; return v ? { best: v.best | 0, plays: v.plays | 0 } : { best: 0, plays: 0 }; };
  function finish(g, p){
    if(g.logged) return g.res;
    if(p == null) p = R.store.me;
    const all = read(), v = all[p] || { best: 0, plays: 0 }, prev = v.best | 0;
    v.best = Math.max(prev, g.streak); v.plays = (v.plays | 0) + 1; v.t = Date.now(); all[p] = v;
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e){}
    g.logged = true;
    g.res = { streak: g.streak, best: v.best, prev, xp: R.ball.XP.hilo(g.streak) };
    R.ball.log("hilo", { score: g.streak, max: 0, mode: "solo", xp: g.res.xp, id: "hilo-" + Date.now().toString(36), detail: { set: g.set, how: g.how },
      label: "Higher or Lower · a run of " + g.streak }, p);
    R.ball.event("game_finish", { game: "hilo", streak: g.streak, how: g.how });
    return g.res;
  }

  R.hiloR = { KEY, STEPS, load, create, call, finish, best, read, get data(){ return D; } };

  /* ---------- the screen ---------- */
  const esc = s => R.esc(s);
  R.hilo = function(el){
    let alive = true, g = null, busy = false;
    const later = (f, ms) => setTimeout(() => { if(alive) f(); }, ms);
    const bar = ctx => R.glow() + '<div class="g-top hs-gbar"><a class="back hs-back" href="#play" aria-label="Menu">' + R.chev + '</a><b class="hs-gtitle long">' + T("Higher or Lower", "Hoger of lager") + (ctx ? '<small class="hs-gctx">' + ctx + "</small>" : "") + "</b><span></span></div>";
    el.innerHTML = bar(T("Loading", "Laden")) + '<div class="g-body">' + R.skel("daily", T("Shuffling the cards…", "De kaarten schudden…")) + "</div>";
    load().then(() => { if(alive) intro(); }).catch(() => { if(alive) el.querySelector(".g-body").innerHTML = '<p class="empty hs-card quiet">' + T("The cards won’t load. Try again in a moment.", "De kaarten laden niet. Probeer het zo nog eens.") + "</p>"; });

    function intro(){
      const b = best();
      el.innerHTML = bar(T("A run", "Een reeks")) + '<div class="g-body hl">' +
        '<div class="m-head hs-photo">' + R.photo("daily-head", "a-ball") + '<h1 class="g-h">' + T("Higher or Lower", "Hoger of lager") + "</h1><p>" + T("One number shown, one hidden. <b>More or fewer?</b> Keep calling it right; one wrong call ends the run.", "Eén getal zichtbaar, één verborgen. <b>Meer of minder?</b> Blijf goed kiezen; één verkeerde keuze en de reeks is voorbij.") + "</p></div>" +
        '<div class="facts"><div><b>' + b.best + "</b><span>" + T("best run", "beste reeks") + "</span></div><div><b>" + b.plays + "</b><span>" + T("runs", "reeksen") + "</span></div><div><b>" + D.cards.length + "</b><span>" + T("cards", "kaarten") + "</span></div></div>" +
        '<div class="hs-rows m-how"><button class="hs-row" id="how" type="button"><span>' + T("How to play", "Zo speel je") + "<small>" + T("The sets, the run and where the numbers come from", "De sets, de reeks en waar de getallen vandaan komen") + "</small></span></button></div>" +
        '<div class="hs-sticky"><button class="go hs-btn" id="go">' + T("Start a run", "Begin een reeks") + "</button></div></div>";
      el.querySelector("#go").onclick = () => { R.sfx.unlock(); g = create(); R.ball.event("game_start", { game: "hilo" }); draw(); };
      el.querySelector("#how").onclick = () => R.sheet("<h2>" + T("Higher or Lower", "Hoger of lager") + '</h2><div class="how">' + R.howHilo().map(h => "<div><b>" + h[0] + "</b><span>" + h[1] + "</span></div>").join("") + "</div>", "howsheet");
      R.fx.stagger(el.querySelector(".g-body"), ".m-head, .facts, .m-how", 0);
    }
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
    return () => { alive = false; };
  };

  R.howHilo = () => [[T("The call", "De keuze"), T("The top card shows its number, the bottom one hides it. Is the hidden number more or fewer (later or earlier, older or younger)? Right, and the hidden card moves up.", "De bovenste kaart toont zijn getal, de onderste verbergt het. Is het verborgen getal meer of minder (later of eerder, ouder of jonger)? Goed, en de verborgen kaart schuift omhoog.")],
    [T("The run", "De reeks"), T("Every right call adds one. One wrong call ends it. Your best run stays on Me.", "Elke goede keuze telt één op. Eén verkeerde en hij is voorbij. Je beste reeks blijft staan.")],
    [T("Like with like", "Appels met appels"), T("The cards come in sets: years, major titles, other titles and medals, matches in a row, ages, head to heads, defeats. After five calls a new set starts with a new top card.", "De kaarten komen in sets: jaartallen, majortitels, andere titels en medailles, partijen op rij, leeftijden, onderlinge duels, nederlagen. Na vijf keuzes begint een nieuwe set met een nieuwe bovenste kaart.")],
    [T("The numbers", "De getallen"), T("Each card is an answer from the quiz’s question bank, checked against its source. Two cards with the same number never meet.", "Elke kaart is een antwoord uit de vragenbank van de quiz, nagelezen tegen de bron. Twee kaarten met hetzelfde getal komen nooit tegen elkaar.")]];
})(window.RACKET);

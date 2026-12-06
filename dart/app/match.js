/* 501 Match: a real leg on the board. Before each visit you pick a question (Easy / Medium /
   Hard); the answer sets your hand for all three darts (see hand.js). Touch the board where
   you want to throw; a loupe above the finger shows the spot, sliding fine-tunes it (finger
   at 0.4 speed, mouse 1:1). The hand breathes: a ring around the crosshair swells and
   settles, and tightens to gold at each still point. Let go then = PERFECT / GOOD release;
   miss it and the tag says EARLY or LATE. Each dart finds its own first still point. The ring
   is the real spread of the dart. A PERFECT shakes off the yips for the rest of the visit.
   Or tap an Aim chip, then hold anywhere and let go. Darts already in the bed block and
   deflect. Against a computer character (hand.js OPP) or a friend on the same phone.
   Hooks (all guarded): D.arena (mount/event/unmount), D.caller (walk-on, every visit,
   requires, moments, stop), D.progress (record + render on the end screen), D.fx (buzz).
   D.match(el, mode) runs the same throw for a mode (the daily, daily.js): no setup, no walk-on,
   no opponent. mode.pref is its fixed setup, mode.head() the top line, mode.tier() and
   mode.question() the visit's question, mode.visit(p, how, darts) reports each visit and says
   whether another one follows, mode.end(p) takes over from the result screen.
   Round 5: the board, the throw and the visits live in oche.js (D.oche), unchanged; this file is the 501 Match's
   setup, its rules for two players (legs, sets, the walk-on, the bull-up, keeping the match, the end screen) and the
   way in for the daily's modes and Road to the Palace. */
(function(D){
  const T = D.T, L = a => T(a[0], a[1]), esc = s => D.esc ? D.esc(s) : String(s);
  const call = (o, fn, a) => { try { const x = D[o]; if(x && typeof x[fn] === "function") return x[fn](...a); } catch(e){ console.warn(o, fn, e); } };
  const arena = (fn, ...a) => call("arena", fn, a);
  const caller = (fn, ...a) => call("caller", fn, a);
  const r1 = v => Math.round(v * 10) / 10;

  /* the setup is remembered on this device; a friend match keeps its own length (fbest, one leg by default) */
  const PKEY = "dart.matchPref";
  const readPref = () => {
    let p = {};
    try { p = JSON.parse(localStorage.getItem(PKEY) || "{}") || {}; } catch(e){}
    p = Object.assign({ vs: "cpu", opp: "molenaar", friend: -1, best: 3, fbest: 1, start: 501, tier: "pick", clock: 15, hcap: "auto", last: {} }, p);
    if(!D.hand.OPP.some(o => o.id === p.opp)) p.opp = "molenaar";
    if(![1, 3, 5].includes(p.best)) p.best = 3;
    if(![1, 3, 5].includes(p.fbest)) p.fbest = 1;
    if(![301, 501].includes(p.start)) p.start = 501;
    if(!["pick", "easy", "medium", "hard"].includes(p.tier)) p.tier = "pick";
    if(![15, 8].includes(p.clock)) p.clock = 15;
    if(!["auto", "off"].includes(p.hcap)) p.hcap = "auto";
    if(!p.last || typeof p.last !== "object") p.last = {};
    return p;
  };
  let pref = readPref();
  /* a Road to the Palace match (pref.cup) plays on its own setup and never changes your 501 Match's */
  const savePref = () => { if(pref.cup) return; try { localStorage.setItem(PKEY, JSON.stringify(pref)); } catch(e){} };
  /* a player's first match: short, and one they can win (hand-sim section 6) */
  const FIRST = { vs: "cpu", opp: "landlord", best: 1, start: 301 };
  const played = i => { const d = call("progress", "data", [i]); return d ? d.tot.n : 1; };
  const bestOf = () => pref.vs === "friend" ? pref.fbest : pref.best;
  const hasFriend = () => { const P = D.store.players; return pref.friend >= 0 && pref.friend !== D.store.me && !!P[pref.friend]; };
  /* who starts on what: [you, the other]. Against a friend the auto handicap lowers the weaker one's score */
  const startsOf = () => {
    if(pref.vs !== "friend" || pref.hcap !== "auto" || !hasFriend()) return [pref.start, pref.start];
    return startsFor(D.store.me, pref.friend, pref.start);
  };
  /* the auto handicap for friends a and b on this phone: the weaker form (the average of their last five matches) starts
     lower. But the head start never goes to whoever won the last match between the two: read on the average alone it
     went to the winner whenever the loser had scored more (audit 5 Dec 2026). Then both start in full, and .won says
     who won that match (the setup's note) */
  function startsFor(a, b, start){
    const s = D.hand.handicap(call("progress", "form", [a]) || 60, call("progress", "form", [b]) || 60, start);
    if(s[0] === s[1]) return s;
    const low = s[0] < s[1] ? a : b, h = call("progress", "h2h", [a, b]), last = h && h.list && h.list[h.list.length - 1];
    if(last && (last.w ? a : b) === low){ const lv = [start, start]; lv.won = low; return lv; }
    return s;
  }

  /* HOW TO PLAY, the whole of it (round 12: the tiers, the bull-up, the handicap, momentum and nerves were missing): on the
     setup's foot, and on the walk-on, where a Quick match starts */
  const rules501 = () => T(
    "<p>A real leg of darts, from 501 or 301 down to zero, the last dart on a double (the bull counts as one). Too much, a 1 left or no double at the end is a bust: the visit scores nothing.</p>" +
    "<p><b>Every visit starts with a question</b>, and you pick how hard. The answer sets your hand for all three darts:</p>" +
    "<ul><li><b>Easy</b>: right is a slight tremble.</li><li><b>Medium</b>: right is a steady hand.</li><li><b>Hard</b>: right is an ice-cold hand, anything else the yips.</li>" +
    "<li>On Easy and Medium a wrong answer shakes you more the further off it was: the nearest wrong one trembles, the furthest gives you the yips, which pull your darts towards the 1. Too late is the yips.</li></ul>" +
    "<p><b>The throw.</b> Touch the board where you want to throw and keep your finger down: the ring around the aim breathes. <b>Let go when it turns gold</b> for a PERFECT or GOOD release; too early or too late and the dart strays. Slide your finger to fine-tune in the loupe, or tap an Aim chip and hold anywhere. A PERFECT shakes off the yips for the rest of the visit.</p>" +
    "<p><b>Momentum.</b> A right answer and two clean releases in a visit earn a pip. Three pips and you’re on fire: a longer gold moment and a stiller hand. A close answer costs a pip, a wrong or late one wipes them all.</p>" +
    "<p><b>Nerves.</b> Every dart at a double that doesn’t win the leg adds a nerve, up to three: the gold moment gets shorter and the ring breathes faster. On a finish you get a pressure question: right calms the nerves.</p>" +
    "<p><b>Against a pro</b> you play one of twelve characters, from the pub to the world stage, each with an average and habits of their own. <b>Against a friend</b> you pass the phone, and a bull-up decides who starts: one dart each at the bull, the closest throws first. With the handicap on Auto the weaker player, by the average of their last five matches, starts lower, but never the one who won your last match.</p>" +
    "<p>Best of 3 or 5: the first to win two or three legs. Who throws first changes every leg.</p>",
    "<p>Een echte leg darts, van 501 of 301 naar nul, de laatste pijl op een dubbel (de bull telt als dubbel). Te veel, 1 over of niet op een dubbel geëindigd is bust: de beurt telt niet.</p>" +
    "<p><b>Elke beurt begint met een vraag</b>, en jij kiest hoe moeilijk. Het antwoord bepaalt je hand voor alle drie de pijlen:</p>" +
    "<ul><li><b>Makkelijk</b>: goed is licht trillend.</li><li><b>Gemiddeld</b>: goed is een vaste hand.</li><li><b>Moeilijk</b>: goed is een ijskoude hand, al het andere bibberen.</li>" +
    "<li>Op makkelijk en gemiddeld trilt je hand meer naarmate je fout antwoord verder weg zat: het dichtstbijzijnde trilt licht, het verste laat je bibberen, en dat trekt je pijlen naar de 1. Te laat is bibberen.</li></ul>" +
    "<p><b>De worp.</b> Raak het bord waar je wilt gooien en houd je vinger erop: de ring rond je mikpunt ademt. <b>Laat los als hij goud wordt</b> voor een PERFECT of GOOD; te vroeg of te laat en de pijl wijkt af. Schuif je vinger om in de loep bij te mikken, of tik op een Mik op-knop en houd je vinger ergens op het bord. Een PERFECT schudt het bibberen af voor de rest van de beurt.</p>" +
    "<p><b>Momentum.</b> Een goed antwoord en twee schone worpen in een beurt geven een streepje. Drie streepjes en je bent lekker bezig: het gouden moment duurt langer en je hand is rustiger. Een bijna-goed antwoord kost een streepje, fout of te laat wist ze allemaal.</p>" +
    "<p><b>Zenuwen.</b> Elke pijl op een dubbel die de leg niet wint, geeft een zenuw, tot drie: het gouden moment wordt korter en de ring ademt sneller. Op een finish krijg je een drukvraag: goed kalmeert de zenuwen.</p>" +
    "<p><b>Tegen een prof</b> speel je tegen een van twaalf types, van de kroeg tot het wereldpodium, elk met een eigen gemiddelde en eigen gewoontes. <b>Tegen een vriend</b> geef je de telefoon door, en een bull-up beslist wie begint: elk één pijl op de bull, wie het dichtst zit, gooit eerst. Met de handicap op Auto begint de zwakkere speler, naar het gemiddelde van de laatste vijf matches, lager, maar nooit wie jullie laatste match won.</p>" +
    "<p>Best of 3 of 5: wie het eerst twee of drie legs wint. Wie eerst gooit, wisselt elke leg.</p>");

  /* A MATCH SURVIVES A RELOAD (round 12). The match as it stands is kept under "dart.live.v1": at the start of every visit,
     once the question is answered (with the hand it gave, so a reload can't buy a new question), when a visit ends and
     when a leg is won (as the next leg starts). Coming back to the 501 Match or Quick match, or Home's card, offers to
     carry on; darts thrown after the answer are thrown again. Leave, and the end of the match, wipe it. A day old, it goes.
     The daily is not kept: its go counts as it stood (daily.js) */
  /* Road to the Palace keeps its match under its own key (round 4): a run is played over days, so it has no day limit, and
     a 501 Match started meanwhile can't overwrite it. liveKey is the key of the match on screen */
  const LIVE = "dart.live.v1", LIVE_MS = 864e5, PLIVE = "dart.palive.v1";
  let liveKey = LIVE;
  const clearLive = () => { try { localStorage.removeItem(liveKey); } catch(e){} };
  function readLive(key){
    key = key || LIVE;
    let s = null;
    try { s = JSON.parse(localStorage.getItem(key) || "null"); } catch(e){}
    if(!s || s.v !== 1 || !Array.isArray(s.pl) || s.pl.length !== 2 || !s.pref || !(key === PLIVE || Date.now() - s.t < LIVE_MS)) return null;
    /* the players must still be on this phone under the same names */
    const P = D.store.players;
    if(s.pl.some(p => !p.cpu && P[p.idx] !== p.name)) return null;
    if(s.pref.vs === "cpu" && !D.hand.OPP.some(o => o.id === s.pref.opp)) return null;
    return s;
  }

  /* Home's Quick match card: the first match, or your last settings */
  const lenOf = b => b === 1 ? T("One leg", "Eén leg") : "Best of " + b;
  function quickCard(){
    pref = readPref();
    const first = !played(D.store.me);
    if(first) Object.assign(pref, FIRST);
    if(!hasFriend()) pref.vs = "cpu";
    const v = esc(pref.vs === "friend" ? D.store.players[pref.friend] : L(D.hand.opp(pref.opp).nick));
    return { first, text: first ? T("One leg of 301 against " + v + ". About two minutes.", "Eén leg 301 tegen " + v + ". Zo’n twee minuten.")
      : lenOf(bestOf()) + " · " + pref.start + " · " + v };
  }

  /* how: "quick" (Home's card), or a mode: another game on the real throw (app/daily.js) */
  /* how.cup: a Road to the Palace match (palace.js), against the computer, in legs or sets:
       cup.pref   its setup ({ opp, best: legs a set or the match, start }); your question tier and clock stay yours
       cup.sets   sets to win (0: the match is in legs)
       cup.head(set, leg)  the top line; cup.walk() the walk-on's first line
       cup.snap   a kept match to carry on (dart.palive.v1)
       cup.end(r) takes over from the result screen: r = { won, me, opp, res (progress.record's), set } */
  D.match = function(el, how){
    const cup = how && how.cup ? how.cup : null;
    const mode = !cup && how && how.pref ? how : null;
    let game = mode ? null : cup ? "palace" : how === "quick" ? "quick" : "match";
    liveKey = cup ? PLIVE : LIVE;
    let alive = true;
    /* fresh from the device each time; someone who has never played starts on the short first match */
    pref = mode ? mode.pref : cup ? Object.assign(readPref(), cup.pref, { vs: "cpu", cup: true }) : readPref();
    if(!mode && !cup && !played(D.store.me)) Object.assign(pref, FIRST);

    /* ---------- setup: one line per choice, Game on always in sight (match.css) ---------- */
    function setup(){
      const H = D.hand, TIER = D.oche.TIER;
      let picking = false;
      const chip = (v, txt) => '<button data-v="' + v + '">' + txt + "</button>";
      const line = (label, id, chips, cls) => '<div class="ms-row' + (cls ? " " + cls : "") + '"><span>' + label + '</span><div class="chips" id="' + id + '">' + chips + "</div></div>";
      el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>501 Match</b><span></span></div>" + D.band("match-head") +
        '<div class="g-body ms"><p class="lead">' + T("Right answer, steady hand. Let go on the gold ring.", "Goed antwoord, vaste hand. Laat los op de gouden ring.") + "</p>" +
        line(T("Against", "Tegen"), "vs", chip("cpu", T("A pro", "Een prof")) + chip("friend", T("A friend", "Een vriend"))) +
        '<div id="vsx"></div>' +
        line(T("Length", "Lengte"), "best", [1, 3, 5].map(b => chip(b, lenOf(b))).join("")) +
        line("Start", "start", chip(501, "501") + chip(301, "301")) +
        line(T("Questions", "Vragen"), "tier", chip("pick", T("Pick", "Kies")) + H.TIERS.map(t => chip(t, L(TIER[t].n))).join(""), "wide") +
        line(T("Clock", "Klok"), "clock", chip(15, "15 s") + chip(8, "8 s")) +
        D.rules(rules501()) +
        '<div class="ms-go"><button class="go" id="go">Game on</button><p class="count" id="ld"></p></div></div>';
      const go = el.querySelector("#go"), ld = el.querySelector("#ld");
      const mark = () => {
        /* the players are read here, not once: a second player can join on this screen */
        const P = D.store.players, me = D.store.me;
        if(!hasFriend()) pref.friend = P.findIndex((p, i) => i !== me);
        [["vs", pref.vs], ["best", bestOf()], ["start", pref.start], ["tier", pref.tier], ["clock", pref.clock]].forEach(([id, v]) =>
          el.querySelectorAll("#" + id + " button").forEach(b => b.classList.toggle("on", b.dataset.v === String(v))));
        const x = el.querySelector("#vsx");
        if(pref.vs === "cpu"){
          const o = H.opp(pref.opp);
          x.innerHTML = '<div class="ms-row"><span>' + T("Who?", "Wie?") + '</span><button class="ms-opp' + (picking ? " open" : "") + '" id="oppb" aria-expanded="' + picking + '"><b>' + esc(L(o.nick)) + "</b><small>" + T("avg ~", "gem ~") + o.avg + "</small><i>›</i></button></div>" +
            (!picking ? "" : '<div class="opps" id="opp">' + H.LEVELS.map((lv, i) =>
            '<p class="opp-lv">' + L(lv) + '</p><div class="opp-g">' + H.OPP.filter(o => o.lvl === i).map(o =>
              '<button data-v="' + o.id + '" class="opp' + (o.id === pref.opp ? " on" : "") + '"><span class="o-n"><b>' + esc(L(o.nick)) + "</b><i>" + o.flag + "</i></span>" +
              "<small>" + esc(o.name) + " · " + T("avg ~", "gem ~") + o.avg + "</small><em>" + esc(L(o.tell)) + "</em></button>").join("") + "</div>").join("") + "</div>");
          x.querySelector("#oppb").onclick = () => { picking = !picking; D.sfx.tick(); mark(); };
          x.querySelectorAll("#opp button").forEach(b => b.onclick = () => { pref.opp = b.dataset.v; picking = false; D.sfx.tick(); mark(); });
        } else if(P.length < 2){
          /* nobody else on this phone yet: their name is all it takes */
          x.innerHTML = '<div class="ms-row"><span>' + T("Who?", "Wie?") + '</span><div id="fr"></div></div>';
          D.addForm(x.querySelector("#fr"), T("Your friend’s name", "Naam van je vriend"), i => { pref.friend = i; setup(); });
        } else {
          const ST = startsOf(), [sa, sb] = ST, low = sa < sb ? P[me] : sb < sa ? P[pref.friend] : null;
          x.innerHTML = line(T("Who?", "Wie?"), "fr", P.map((p, i) => i === me ? "" : '<button data-v="' + i + '"' + (i === pref.friend ? ' class="on"' : "") + ">" + esc(p) + "</button>").join("")) +
            (!hasFriend() ? "" : line(T("Handicap", "Handicap"), "hc", chip("auto", T("Auto", "Auto")) + chip("off", T("Off", "Uit"))) +
              (pref.hcap === "auto" ? '<p class="ms-note">' + (low ? esc(low) + T(" starts on <b>", " begint op <b>") + Math.min(sa, sb) + "</b>"
                : (ST.won != null ? esc(P[ST.won]) + T(" won your last match, so no head start. ", " won jullie laatste match, dus geen voorsprong. ") : "") + T("Level: you both start on <b>", "Gelijk: jullie beginnen allebei op <b>") + sa + "</b>") + "</p>" : ""));
          x.querySelectorAll("#fr button").forEach(b => b.onclick = () => { pref.friend = +b.dataset.v; mark(); });
          x.querySelectorAll("#hc button").forEach(b => { b.classList.toggle("on", b.dataset.v === pref.hcap); b.onclick = () => { pref.hcap = b.dataset.v; mark(); }; });
        }
        const stuck = pref.vs === "friend" && !hasFriend();
        go.disabled = stuck; ld.textContent = stuck ? T("Add a second player first.", "Voeg eerst een tweede speler toe.") : "";
      };
      el.querySelectorAll("#vs button").forEach(b => b.onclick = () => { pref.vs = b.dataset.v; mark(); });
      el.querySelectorAll("#best button").forEach(b => b.onclick = () => { if(pref.vs === "friend") pref.fbest = +b.dataset.v; else pref.best = +b.dataset.v; mark(); });
      el.querySelectorAll("#start button").forEach(b => b.onclick = () => { pref.start = +b.dataset.v; mark(); });
      el.querySelectorAll("#tier button").forEach(b => b.onclick = () => { pref.tier = b.dataset.v; mark(); });
      el.querySelectorAll("#clock button").forEach(b => b.onclick = () => { pref.clock = +b.dataset.v; mark(); });
      mark();
      go.onclick = () => {
        savePref();
        go.disabled = true; ld.textContent = T("Loading questions…", "Vragen laden…");
        D.qs.load().then(() => alive && start()).catch(() => { go.disabled = false; ld.textContent = T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens."); });
      };
    }
    /* Quick match (Home): no setup, straight to the walk-on. The full setup stays behind the 501 Match card */
    function quick(){
      if(!hasFriend()) pref.vs = "cpu";
      savePref();
      el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Menu") + '<b>501 Match</b><span></span></div><div class="g-body">' + D.skel("match", T("Loading questions…", "Vragen laden…")) + "</div>";
      D.qs.load().then(() => alive && start()).catch(() => { if(alive){ setup(); el.querySelector("#ld").textContent = T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens."); } });
    }

    /* ---------- the match: the oche (oche.js) with the 501 Match's rules ---------- */
    let E = null;
    function start(snap){
      snap = snap && snap.v === 1 && (!mode || snap.mode) ? snap : null;
      if(E) E.halt();
      const H = D.hand, me = D.store.me, PL = D.store.players, OP = pref.vs === "cpu" ? H.opp(pref.opp) : null, BEST = bestOf(), ST = startsOf();
      /* the very first match against the computer opens with one guided dart */
      const coach = !!OP && !played(me) && !snap;
      const mk = (name, idx, cpu, st) => D.oche.player(name, idx, cpu, st, pref.last[idx], cpu && OP ? OP.id : null);
      const pl = [mk(PL[me], me, false, ST[0]), OP ? mk(OP.name, -1, true, pref.start) : mk(PL[pref.friend], pref.friend, false, ST[1])];
      if(mode) pl.length = 1;
      /* carrying on: the players as they were kept */
      if(snap) snap.pl.forEach((x, i) => Object.assign(pl[i], x));
      const LEGS = Math.ceil(BEST / 2), SETS = cup && cup.sets > 1 ? cup.sets : 0, matchId = snap && snap.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      if(game && !snap) D.ball.event("game_start", { game, mode: OP ? "cpu" : "friend", level: OP ? OP.id : null, start: pref.start, best: BEST, sets: SETS || null });
      const R = {
        pl, snap, clock: pref.clock, legs: LEGS, sets: SETS,
        head: (leg, set) => mode ? mode.head() : cup ? cup.head(SETS ? set : 0, leg) : "Leg " + leg + (BEST > 1 ? " · best of " + BEST : ""),
        tier: () => pref.tier,
        picked: (p, t) => { pref.last[p.idx] = t; savePref(); },
        /* Leave: the end of the match for good; a mode says goodbye its own way (the daily's counted go); a Road to the Palace
           match is kept (the run is played over days) and goes back to its page */
        stop(){ if(!mode && !cup) clearLive(); else if(mode && mode.leave) mode.leave(); return D.go(cup ? "#palace" : "#spelen"); },
        sure: () => mode && mode.sure ? mode.sure() : cup ? T("Leave? It’s kept", "Stoppen? Hij blijft bewaard") : T("Sure? Tap again", "Zeker? Tik nog eens"),
        /* against a friend the bull-up decides who throws first, so the caller waits for it */
        bulled: w => caller("walkon", pl[w].name, { best: BEST, start: pref.start, opp: pl[1 - w].name }),
        clear: clearLive,
        keep(s){
          try {
            s = Object.assign({ v: 1, t: Date.now(), game, id: matchId, pref: { vs: pref.vs, opp: pref.opp, friend: pref.friend, best: pref.best, fbest: pref.fbest, start: pref.start, tier: pref.tier, clock: pref.clock, hcap: pref.hcap } }, s);
            if(cup) s.cup = cup.key || null;
            localStorage.setItem(liveKey, JSON.stringify(s));
          } catch(e){}
        },
        end
      };
      /* a mode (the daily): its hooks as they are, its question and tier, and it keeps itself (dart.daylive.v1) */
      if(mode){
        const via = k => typeof mode[k] === "function" ? (...a) => mode[k](...a) : undefined;
        Object.assign(R, { mode: true, left: via("left"), sbx: via("sbx"), target: via("target"), aims: via("aims"), ask: via("ask"), question: via("question"),
          visit: via("visit"), pop: via("pop"), climb: !!mode.climb, tier: () => mode.tier(), clear: undefined,
          open: (p, tier) => { if(mode.keep) mode.keep(p, { open: tier }); },
          keep: (s, over) => { if(mode.keep) mode.keep(s.pl[0], over.q ? { q: over.q } : {}); } });
      }
      E = D.oche(el, R);
      const $ = E.$, avg = E.avg, coPct = E.coPct;

      function end(w){
        if(!mode) clearLive();
        if(mode){ arena("unmount"); return mode.end(w); }
        arena("event", "match", { name: w.name, cpu: w.cpu }); arena("unmount");
        /* in sets the record counts the legs of the whole match */
        const legsOf = p => E.legsAll(p);
        const human = pl.filter(p => !p.cpu), pbs = [];
        human.forEach(p => {
          if(p.darts < 9) return;
          const old = D.store.rec(p.idx, "m501"), v = r1(avg(p));
          if(D.store.result("m501", v, p.idx)) pbs.push({ name: p.name, old: old && old.best, v });
        });
        const res = call("progress", "record", [{ mode: "501", start: pref.start, best: BEST, opponent: OP ? { id: OP.id, name: OP.name, nick: OP.nick[0], level: ["easy", "medium", "hard", "expert", "expert"][OP.lvl] } : null, when: Date.now(),
          players: pl.map(p => ({ idx: p.idx, name: p.name, cpu: p.cpu, start: p.start, won: p === w, legs: legsOf(p), darts: p.darts, scored: p.scored, avg: r1(avg(p)), n180: p.n180, n140: p.n140, hiCo: p.hiCo,
            coHits: legsOf(p), coDarts: p.atD, qRight: p.qRight, qAll: p.qAll, pressRight: p.pqRight, pressAll: p.pq, perfect: p.pv, perfectReleases: p.perfect, good: p.good, hits: p.hits,
            legDarts: p.legWon, checkouts: p.checkouts, robin: p.robin, busts: p.busts, bounce: p.bo, offDart: p.offDart })) }]);
        const won = !w.cpu && w.idx === D.store.me;
        /* Road to the Palace draws its own result (palace.js) and sends it to BALL itself */
        if(cup){
          const sum = p => ({ name: p.name, legs: legsOf(p), sets: p.sets, avg: p.darts ? r1(avg(p)) : 0, n180: p.n180, hiCo: p.hiCo, co: coPct(p), right: p.qRight, asked: p.qAll, darts: p.darts });
          return cup.end({ won, me: sum(pl.find(p => !p.cpu)), opp: sum(pl.find(p => p.cpu)), res, sets: SETS, id: matchId });
        }
        toBall(w);
        const row = (l, f) => "<tr><th>" + l + "</th>" + pl.map(p => "<td>" + f(p) + "</td>").join("") + "</tr>";
        el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>" + T("Result", "Uitslag") + "</b><span></span></div>" +
          '<div class="g-body end m-end' + (w.cpu ? " lost" : "") + '"><p class="lbl">' + lenOf(BEST) + " · " + pref.start + (OP ? " · " + esc(L(OP.nick)) : "") + '</p>' +
          '<p class="verdict">' + esc(w.name) + (w.cpu ? T(" wins. Rematch?", " wint. Revanche?") : T(" wins!", " wint!")) + '</p><p class="chalk huge">' + pl[0].legs + "–" + pl[1].legs + "</p>" +
          pbs.map(b => '<div class="m-pb"><span>' + T("New personal best", "Nieuw persoonlijk record") + "</span><b>" + esc(b.name) + "</b><em>" + (b.old ? b.old.toFixed(1) + " → " : "") + b.v.toFixed(1) + "</em></div>").join("") +
          '<div class="prog-slot"></div>' +
          '<div class="row m-act"><button class="go" id="again">' + T("Rematch", "Revanche") + '</button><button class="go ghost" id="share">' + T("Share", "Delen") + '</button><a class="go ghost" href="#spelen">Menu</a></div>' +
          '<div class="chalkboard"><table class="st"><thead><tr><th></th>' + pl.map(p => "<th>" + esc(p.name) + "</th>").join("") + "</tr></thead><tbody>" +
          (pl[0].start !== pl[1].start ? row(T("Started on", "Begon op"), p => p.start) : "") +
          row(T("Average", "Gemiddelde"), p => p.darts ? avg(p).toFixed(1) : "–") + row(T("Darts", "Pijlen"), p => p.darts) + row("180s", p => p.n180) + row("140+", p => p.n140) + row(T("Highest checkout", "Hoogste finish"), p => p.hiCo || "–") +
          row(T("Checkout %<small>legs / darts at a double</small>", "Finish %<small>legs / pijlen op een dubbel</small>"), p => p.atD ? Math.round(p.legs / p.atD * 100) + "%<small> " + p.legs + "/" + p.atD + "</small>" : "–") +
          row(T("Questions right", "Vragen goed"), p => p.cpu ? "–" : p.qRight + "/" + p.qAll) +
          (human.some(p => p.pq) ? row(T("Pressure questions", "Drukvragen"), p => p.cpu ? "–" : p.pqRight + "/" + p.pq) : "") +
          row(T("Clean releases<small>PERFECT / GOOD</small>", "Schone worpen<small>PERFECT / GOOD</small>"), p => p.cpu ? "–" : p.perfect + "<small> / " + p.good + "</small>") +
          (pl.some(p => p.offDart) ? row(T("Off a dart", "Via een pijl"), p => p.offDart) : "") +
          (pl.some(p => p.robin) ? row("Robin Hoods", p => p.robin) : "") +
          (pl.some(p => p.bo) ? row(T("Bounce-outs", "Uitstuiteraars"), p => p.bo) : "") +
          "</tbody></table></div></div>";
        /* the XP bar fills once the "wins the match" sting has cleared, not under it */
        /* no confetti when the computer wins, also for a personal best on the way (audit 5 Dec 2026) */
        call("progress", "render", [el.querySelector(".prog-slot"), res, 2600, { party: !w.cpu }]);
        el.querySelector("#again").onclick = start;
        /* the result as a picture (card.js) */
        const sb = el.querySelector("#share"), pic = D.card.ready(() => D.card.match(cardOf(w)));
        sb.onclick = () => { D.ball.event("share", { game }); D.card.share(pic, shareLine(w), sb, "DART", "dart-match.png"); };
        if(pbs.length && !w.cpu){ D.sfx.good(); setTimeout(() => alive && call("fx", "party", []), 600); }
        else if(pbs.length) D.sfx.good();
        else if(won) D.sfx.good();
      }

      /* ---------- to BALL (round 12): the finish for Your games and the Quiz table, and the share picture ----------
         XP for BALL's table, from the player on this phone: 40 to play, 10 a right answer, 20 a leg, and a win 60 plus 25
         a level of the character beaten (most 300; a friend match has no level) */
      function xpFor(p, won){ return Math.min(game === "quick" ? 200 : 400, 40 + 10 * p.qRight + 20 * p.legs + (won ? 60 + (OP ? 25 * OP.lvl : 0) : 0)); }
      function toBall(w){
        const me = pl.find(p => !p.cpu && p.idx === D.store.me) || pl[0], other = pl.find(p => p !== me), won = w === me;
        D.ball.log(game, { score: me.legs, max: LEGS, won, mode: OP ? "cpu" : "friend", level: OP ? OP.id : null, xp: xpFor(me, won), id: matchId,
          detail: { vs: OP ? L(OP.nick) : other.name } });
        D.ball.event("game_finish", { game, won, legs_for: me.legs, legs_against: other.legs, opp: OP ? OP.id : "friend", start: pref.start, best: BEST,
          avg: r1(avg(me)), right: me.qRight, asked: me.qAll });
      }
      const cardOf = w => ({ head: (game === "quick" ? T("Quick match", "Snelle match") : "501 Match") + " · " + (BEST > 1 ? "Best of " + BEST : T("One leg", "Eén leg")) + " · " + pref.start,
        verdict: w.name + T(" wins", " wint") + (OP ? " · " + L(OP.nick) : ""), lost: !!w.cpu,
        players: pl.map(p => ({ name: p.name, legs: p.legs, avg: p.darts ? avg(p) : 0, n180: p.n180, hiCo: p.hiCo, co: coPct(p) })),
        foot: T("Questions right ", "Vragen goed ") + pl.filter(p => !p.cpu).map(p => p.qRight + "/" + p.qAll).join(" · ") });
      const shareLine = w => "DART · " + pl[0].name + " " + pl[0].legs + "–" + pl[1].legs + " " + pl[1].name + " · " + pref.start + (pl[0].darts ? T(" · avg ", " · gem ") + avg(pl[0]).toFixed(1) : "");

      /* a mode goes straight to the first visit, and so does a match carried on */
      if(mode || snap) return E.begin();
      /* walk-on, then the first visit */
      const ban = $("#ban"); ban.hidden = false; ban.className = "banner walk";
      const low = pl[0].start < pl[1].start ? pl[0] : pl[1].start < pl[0].start ? pl[1] : null;
      ban.innerHTML = '<p class="lbl">' + (cup ? esc(cup.walk()) : (BEST > 1 ? "Best of " + BEST + " legs" : T("One leg", "Eén leg")) + " · " + pref.start) + '</p><p class="pass-n" style="--pc:var(--p' + (pl[0].cpu ? 2 : pl[0].idx % 3) + ')">' + esc(pl[0].name) + '</p><p class="vs">vs</p><p class="pass-n" style="--pc:var(--p' + (pl[1].cpu ? 2 : pl[1].idx % 3) + ')">' + esc(pl[1].name) + "</p>" +
        (OP ? '<p class="w-nick">“' + esc(L(OP.nick)) + "” · " + OP.flag + " · " + T("avg ~", "gem ~") + OP.avg + '</p><p class="w-tell">' + esc(L(OP.tell)) + "</p>" : "") +
        (low ? '<p class="w-tell">' + esc(low.name) + T(" starts on ", " begint op ") + low.start + "</p>" : "") +
        '<button class="go" id="gl">Game on</button>';
      arena("event", "walkon", { a: pl[0].name, b: pl[1].name, nick: OP ? L(OP.nick) : "" });
      const walkOn = () => { if(OP) caller("walkon", pl[0].name, { best: BEST, start: pref.start, opp: OP.nick[0] }); };
      walkOn();
      /* the caller's voice: off for a new player, one tap here turns it on and you hear it at once */
      const vo = document.createElement("button"), hears = () => D.store.sound && D.store.voice;
      const voMark = () => { vo.className = "w-voice" + (hears() ? " on" : ""); vo.setAttribute("aria-pressed", String(!!hears())); vo.textContent = hears() ? T("Caller’s voice: on", "Stem van de caller: aan") : T("Caller’s voice: off", "Stem van de caller: uit"); };
      vo.onclick = () => {
        const v = !hears();
        D.store.setVoice(v); if(v) D.store.setSound(true);
        voMark(); D.sfx.tick();
        if(v){ D.caller.unlock(); walkOn(); } else caller("stop");
      };
      voMark(); $("#gl").before(vo);
      /* How to play on the walk-on: a Quick match has no setup page to carry it (round 12) */
      $("#gl").insertAdjacentHTML("afterend", D.rules(rules501()));
      $("#gl").onclick = () => { ban.hidden = true; ban.className = "banner"; if(!OP) E.bullUp(); else if(coach) E.warmUp(); else E.begin(); };
    }

    /* a match left behind (a reload, the phone's back, another tab): carry on, or a new one */
    function offer(live){
      const [a, b] = live.pl, best = live.pref.vs === "friend" ? live.pref.fbest : live.pref.best, p = live.pl[live.turn] || a;
      el.innerHTML = '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>" + (live.game === "quick" ? T("Quick match", "Snelle match") : "501 Match") + "</b><span></span></div>" + D.band("match-head") +
        '<div class="g-body ms d-live"><p class="lbl">' + T("Your match is waiting", "Je match wacht op je") + '</p>' +
        '<div class="dl-sb">' + [a, b].map(x => '<div><b>' + esc(x.name) + '</b><span class="chalk">' + x.legs + '</span><em>' + T("needs ", "nog ") + x.left + "</em></div>").join("") + "</div>" +
        '<p class="lead">' + "Leg " + live.leg + (best > 1 ? " · best of " + best : "") + " · " + live.pref.start + " · " + esc(p.name) + T(" to throw", " gooit") + "</p>" +
        '<div class="ms-go"><button class="go" id="carry">' + T("Carry on", "Verder spelen") + '</button><button class="go ghost" id="fresh">' + T("New match", "Nieuwe match") + '</button><p class="count" id="ld"></p></div></div>';
      const go = el.querySelector("#carry");
      go.onclick = () => {
        go.disabled = true; el.querySelector("#ld").textContent = T("Loading questions…", "Vragen laden…");
        pref = Object.assign(readPref(), live.pref); game = live.game === "quick" ? "quick" : "match";
        D.ball.event("game_resume", { game: live.game, leg: live.leg });
        D.qs.load().then(() => alive && start(live)).catch(() => { go.disabled = false; el.querySelector("#ld").textContent = T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens."); });
      };
      el.querySelector("#fresh").onclick = () => { clearLive(); pref = readPref(); if(!played(D.store.me)) Object.assign(pref, FIRST); how === "quick" ? quick() : setup(); };
    }
    const live = !mode && !cup && readLive();
    if(mode) start(mode.snap || null); else if(cup) start(cup.snap || null); else if(live) offer(live); else if(how === "quick") quick(); else setup();
    return () => { alive = false; if(E) E.stop(); caller("stop"); arena("unmount"); };
  };
  D.match.quick = quickCard;
  D.match.startsFor = startsFor;
  D.match.live = readLive;
  D.match.PLIVE = PLIVE;
  D.match.clearLive = () => { try { localStorage.removeItem(LIVE); } catch(e){} };
})(window.DART);

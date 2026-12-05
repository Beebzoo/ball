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
   whether another one follows, mode.end(p) takes over from the result screen. */
(function(D){
  const T = D.T, L = a => T(a[0], a[1]), esc = s => D.esc ? D.esc(s) : String(s);
  const call = (o, fn, a) => { try { const x = D[o]; if(x && typeof x[fn] === "function") return x[fn](...a); } catch(e){ console.warn(o, fn, e); } };
  const arena = (fn, ...a) => call("arena", fn, a);
  const caller = (fn, ...a) => call("caller", fn, a);
  const buzz = p => call("fx", "buzz", [p]);
  const calm = () => !!call("fx", "calm", []);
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
  const savePref = () => { try { localStorage.setItem(PKEY, JSON.stringify(pref)); } catch(e){} };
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
  const TIER = {
    easy: { n: ["Easy", "Makkelijk"], say: ["right = slight tremble", "goed = licht trillend"] },
    medium: { n: ["Medium", "Gemiddeld"], say: ["right = steady hand", "goed = vaste hand"] },
    hard: { n: ["Hard", "Moeilijk"], say: ["right = ice · wrong = yips", "goed = ijs · fout = bibberen"] }
  };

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
  const LIVE = "dart.live.v1", LIVE_MS = 864e5;
  const clearLive = () => { try { localStorage.removeItem(LIVE); } catch(e){} };
  function readLive(){
    let s = null;
    try { s = JSON.parse(localStorage.getItem(LIVE) || "null"); } catch(e){}
    if(!s || s.v !== 1 || !Array.isArray(s.pl) || s.pl.length !== 2 || !s.pref || !(Date.now() - s.t < LIVE_MS)) return null;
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
  D.match = function(el, how){
    const mode = how && how.pref ? how : null;
    let game = mode ? null : how === "quick" ? "quick" : "match";
    let alive = true, raf = 0;
    const timers = new Set();
    const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); if(alive) f(); }, ms); timers.add(t); return t; };
    let qc = null;
    const stopAll = () => { timers.forEach(clearTimeout); timers.clear(); cancelAnimationFrame(raf); if(qc){ qc.stop(); qc = null; } };
    let stopChase = () => {};
    /* fresh from the device each time; someone who has never played starts on the short first match */
    pref = mode ? mode.pref : readPref();
    if(!mode && !played(D.store.me)) Object.assign(pref, FIRST);

    /* ---------- setup: one line per choice, Game on always in sight (match.css) ---------- */
    function setup(){
      const H = D.hand;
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

    /* ---------- the match ---------- */
    function start(snap){
      snap = snap && snap.v === 1 && !mode ? snap : null;
      stopAll(); stopChase();
      const H = D.hand, me = D.store.me, PL = D.store.players, OP = pref.vs === "cpu" ? H.opp(pref.opp) : null, QTIME = pref.clock, BEST = bestOf(), ST = startsOf();
      /* the very first match against the computer opens with one guided dart */
      const coach = !!OP && !played(me) && !snap;
      const mk = (name, idx, cpu, st) => ({ name, idx, cpu, start: st, left: st, legs: 0, darts: 0, legDarts: 0, scored: 0, n180: 0, n140: 0, hiCo: 0, atD: 0, bo: 0,
        qRight: 0, qAll: 0, pq: 0, pqRight: 0, last: null, mom: 0, missD: 0, perfect: 0, good: 0, robin: 0, offDart: 0, hits: [], legWon: [], checkouts: [], busts: 0, pv: 0, dDone: 0, tier: pref.last[idx] || "medium", form: null, nine: false, right: false });
      const pl = [mk(PL[me], me, false, ST[0]), OP ? mk(OP.name, -1, true, pref.start) : mk(PL[pref.friend], pref.friend, false, ST[1])];
      if(mode) pl.length = 1;
      /* carrying on: the players as they were kept */
      if(snap) snap.pl.forEach((x, i) => Object.assign(pl[i], x));
      const need = Math.ceil(BEST / 2), matchId = snap && snap.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      let resumeQ = snap && snap.q || null;
      let leg = snap ? snap.leg : 1, starter = snap ? snap.starter : 0, turn = snap ? snap.turn : 0, phase = "idle", free = null, handOver = false, grade = 0, ph = 0, visit = [], visitStart = 0, visitPts = [], visitClean = 0, visitPerf = 0,
        aim = D.board.target({ m: 3, n: 20 }), hold = null, locked = null, t0 = performance.now(), chase = null;

      arena("unmount");
      if(game && !snap) D.ball.event("game_start", { game, mode: OP ? "cpu" : "friend", level: OP ? OP.id : null, start: pref.start, best: BEST });
      el.innerHTML = '<div class="g-top d-mtop"><span></span><b id="legx"></b><button class="back" id="stop">' + T("Leave", "Stoppen") + "</button></div>" +
        '<div class="g-body m">' +
        '<div class="sb" id="sb">' + pl.map((p, i) => '<div class="sbp" data-i="' + i + '" style="--pc:var(--p' + (p.cpu ? 2 : p.idx % 3) + ')"><i class="dot"></i><b class="nm">' + esc(p.name) + (p.cpu ? "<small>" + OP.flag + "</small>" : "") + '</b><span class="lg"></span><span class="chalk lf"></span><span class="sbx"></span></div>').join("") + "</div>" +
        '<div class="m-board" id="mb">' + D.board.svg({ cls: "big" }) + '<div class="handtag" id="ht"></div><div class="m-chy" id="chy"></div><div class="m-coach" id="coach" hidden></div>' +
        '<div class="loupe" id="lp" hidden>' + D.board.svg({ cls: "lp" }) + '<span class="lp-l" id="lpl"></span></div></div>' +
        '<div class="m-info"><div class="m-fin" id="fin"></div><div class="slots" id="slots"></div><div class="aimchips" id="ac"></div><p class="m-hint" id="hint"></p></div>' +
        '<div class="sheet" id="sheet" hidden></div><div class="banner" id="ban" hidden></div></div><div class="visit" id="vis"></div>';
      const $ = s => el.querySelector(s), svg = el.querySelector(".m-board .board"), NS = "http://www.w3.org/2000/svg";
      const lp = $("#lp"), lsvg = lp.querySelector(".board"), lpl = $("#lpl"), mb = $("#mb");
      if(call("timing", "on", [])) mb.insertAdjacentHTML("beforeend", '<div class="m-timing" id="tm">' + esc(D.timing.line()) + "</div>");
      /* Stop asks first (Leave ends the match for good; a reload or the back button keeps it, see LIVE): a second tap within three seconds leaves */
      const stopB = $("#stop");
      let sure = 0;
      stopB.onclick = () => {
        if(sure){ if(!mode) clearLive(); return D.go("#spelen"); }
        stopB.textContent = mode && mode.sure ? mode.sure() : T("Sure? Tap again", "Zeker? Tik nog eens"); stopB.classList.add("sure"); buzz(10);
        sure = later(() => { sure = 0; stopB.textContent = T("Leave", "Stoppen"); stopB.classList.remove("sure"); }, 3000);
      };
      arena("mount", el.querySelector(".g-body.m"));
      /* the crosshair: anchor (where you aim), cross (aim + wobble) and the breathing ring */
      const mkAim = (r, w) => { const g = document.createElementNS(NS, "g"); g.setAttribute("class", "aim"); g.style.display = "none";
        g.innerHTML = '<circle class="anchor" r="' + w * 1.6 + '"/><g class="cross"><circle r="' + r + '" stroke-width="' + w + '"/><circle r="' + w + '" class="c0"/>' +
          ["-1.7,-0.5", "0.5,1.7"].map(v => { const [a, b] = v.split(",").map(Number); return '<line x1="' + a * r + '" x2="' + b * r + '" stroke-width="' + w + '"/><line y1="' + a * r + '" y2="' + b * r + '" stroke-width="' + w + '"/>'; }).join("") +
          '<circle class="breath" r="' + r * 2 + '" stroke-width="' + w * 0.9 + '"/></g>';
        return g; };
      const aimG = mkAim(10, 1.6), aimL = mkAim(3.4, 0.45);
      svg.appendChild(aimG); lsvg.appendChild(aimL);
      const parts = g => ({ g, cross: g.querySelector(".cross"), anchor: g.querySelector(".anchor"), ring: g.querySelector(".breath") });
      const AG = parts(aimG), AL = parts(aimL);

      const avg = p => p.darts ? (p.scored / p.darts * 3) : 0;
      const onFinish = left => left <= 170 && D.co.possible(left);
      const atDouble = left => (left <= 40 && left % 2 === 0) || left === 50;
      const lab = d => d.bo ? T("Bounce-out", "Eruit") : d.robin ? "Robin Hood" : D.co.label(d);
      /* momentum and nerves for the hand right now */
      const stOf = p => ({ mom: p.mom, nerves: atDouble(p.left) ? Math.min(3, p.missD) : 0 });
      function board(){
        $("#legx").textContent = mode ? mode.head() : "Leg " + leg + (BEST > 1 ? " · best of " + BEST : "");
        pl.forEach((p, i) => {
          const row = el.querySelector('.sbp[data-i="' + i + '"]');
          row.classList.toggle("on", i === turn);
          row.classList.toggle("fire", p.mom >= 3);
          row.querySelector(".lg").textContent = BEST > 1 ? p.legs : "";
          row.querySelector(".lf").textContent = p.left;
          const r = p.left <= 170 && D.co.show(p.left);
          row.querySelector(".sbx").innerHTML = (r ? "<em>" + r.map(D.co.label).join(" ") + "</em>" : "") +
            (p.mom ? '<i class="mpips" title="' + T("In the zone", "In de zone") + '">' + "<b></b>".repeat(p.mom) + "</i>" : "") +
            '<span class="ag">' + T("avg ", "gem ") + (p.dDone ? (p.scored / p.dDone * 3).toFixed(1) : "–") + "</span>" +
            (p.last != null ? '<b class="last">' + T("last ", "vorige ") + p.last + "</b>" : "");
        });
        $("#slots").innerHTML = [0, 1, 2].map(i => '<span class="' + (visit[i] ? "used" + (visit[i].bo || visit[i].robin ? " bo" : "") : "") + '">' + (visit[i] ? lab(visit[i]) : "") + "</span>").join("");
      }
      /* "on a finish": the route big above the slots, the next dart's bed glowing on the board */
      function finish(){
        const p = pl[turn], k = 3 - visit.length, r = onFinish(p.left) && D.co.show(p.left), fin = $("#fin");
        svg.querySelectorAll(".bed.tgt").forEach(x => x.remove());
        if(!r || r.length > k || phase === "after"){ fin.innerHTML = ""; fin.className = "m-fin"; return; }
        fin.className = "m-fin show";
        fin.innerHTML = '<span class="lbl">' + T("On a finish · ", "Op een finish · ") + p.left + "</span><div>" + r.map((d, i) => '<b class="' + (i === 0 ? "now" : "") + '">' + D.co.label(d) + "</b>").join("<i>›</i>") + "</div>";
        if(!p.cpu) D.board.light(svg, r[0], "tgt", 0);
      }
      const same = (a, b) => a && b && a.m === b.m && a.n === b.n;
      /* the first dart of a finish that fits the darts left */
      function finNow(p){ const r = D.co.show(p.left); return r && r.length <= 3 - visit.length ? r[0] : null; }
      function aimOpts(p){
        const f = finNow(p), opts = f ? [f] : [];
        [{ m: 3, n: 20 }, { m: 3, n: 19 }, { m: 2, n: 25 }].forEach(d => { if(!opts.some(o => same(o, d))) opts.push(d); });
        return opts.slice(0, 4);
      }
      /* a chip stays on through the visit, back on its bed after any slide, until a finish asks
         for another dart, it would bust, or it isn't one of the chips any more */
      function keepAim(p){
        if(!locked) return;
        const f = finNow(p);
        if(f ? !same(f, locked) : D.co.val(locked) > p.left - 2 || !aimOpts(p).some(d => same(d, locked))) locked = null;
        else aim = D.board.target(locked).slice();
      }
      function chips(){
        const p = pl[turn], fin = finNow(p), opts = aimOpts(p);
        $("#ac").innerHTML = "<span>" + T("Aim", "Mik op") + "</span>" + opts.map((d, i) => '<button data-i="' + i + '" class="' + (i === 0 && fin ? "fin" : "") + (same(locked, d) ? " on" : "") + '">' + D.co.label(d) + "</button>").join("");
        $("#ac").querySelectorAll("button").forEach(b => b.onclick = () => {
          const d = opts[+b.dataset.i];
          locked = same(locked, d) ? null : d;
          if(locked) aim = D.board.target(locked).slice();
          D.sfx.tick(); chips(); hint();
        });
      }
      function hint(){
        $("#hint").textContent = locked ? T("Aiming at " + D.co.label(locked) + ": hold anywhere, let go when the ring tightens to gold. Tap it again to aim freely.", "Je mikt op " + D.co.label(locked) + ": houd je vinger op het bord, laat los als de ring goud wordt. Tik nog eens om vrij te mikken.")
          : T("Touch where you want to throw, slide to fine-tune. Let go when the ring tightens to gold.", "Raak aan waar je wilt gooien, schuif om bij te stellen. Laat los als de ring goud wordt.");
      }
      /* the hand tag above the board: the hand, plus nerves or on fire. up: a PERFECT just shook off the yips */
      function tag(up){
        const p = pl[turn], st = stOf(p), ht = $("#ht");
        if(p.cpu){ ht.className = "handtag"; return; }
        ht.innerHTML = esc(L(H.HANDS[grade].name)) + (up ? ' <span class="up">' + T("Yips gone", "Bibbers weg") + "</span>" : "") + (st.nerves ? ' <span class="nv">' + T("Nerves ×", "Zenuwen ×") + st.nerves + "</span>" : "") + (p.mom >= 3 ? ' <span class="fi">' + T("On fire", "Lekker bezig") + "</span>" : "");
        ht.className = "handtag show h" + grade;
      }

      /* ---------- the crosshair: aim + the wobble of your hand + the breathing ring ---------- */
      const LW = 62, CALM = calm();
      let lastWin = 0, lastRel = null;
      function loop(){
        raf = requestAnimationFrame(loop);
        if(phase !== "throw"){ aimG.style.display = "none"; if(!lp.hidden) lp.hidden = true; return; }
        aimG.style.display = "";
        const now = performance.now(), s = (now - t0) / 1000, p = pl[turn], st = stOf(p);
        let hs = null;
        if(hold){
          if(now - hold.moved > 120) hold.rest += Math.min(0.1, (now - hold.tick) / 1000);
          hold.tick = now;
          hs = { b: (now - hold.t0) / 1000, rest: hold.rest, first: hold.first };
        }
        const br = H.breath(hs, grade, st), w = H.wobble(aim, s, grade, ph, hs, st), blk = H.blocked(aim, visitPts);
        const at = "translate(" + aim[0].toFixed(2) + " " + aim[1].toFixed(2) + ")", ct = "translate(" + (aim[0] + w[0]).toFixed(2) + " " + (aim[1] + w[1]).toFixed(2) + ")";
        const h = H.mods(grade, st), ring = hs ? H.ring(grade, st, CALM ? { win: 1, base: h.minE, tired: 1 } : br) : 0;
        const cls = "aim" + (hold ? " hold" : "") + (hs ? " breathe" : "") + (br.win === 2 ? " win2" : br.win ? " win1" : "") + (br.tired > 1.04 ? " tired" : "") + (blk ? " blocked" : "") + (st.nerves ? " nerves" : "") + (p.mom >= 3 ? " fire" : "");
        [AG, AL].forEach((A, i) => {
          if(i === 1 && !hold){ A.g.style.display = "none"; return; }
          A.g.style.display = "";
          A.anchor.setAttribute("transform", at); A.cross.setAttribute("transform", ct);
          if(A.g.getAttribute("class") !== cls) A.g.setAttribute("class", cls);
          if(hs) A.ring.setAttribute("r", (i ? Math.min(ring, LW / 2 - 2) : ring).toFixed(2));
          /* no motion (reduced-motion setting): the ring fades in towards the still point instead */
          if(hs && CALM) A.ring.style.opacity = (1 - 0.8 * (br.base - h.minE) / (1 - h.minE)).toFixed(2);
        });
        if(hold){
          lsvg.setAttribute("viewBox", (aim[0] - LW / 2).toFixed(2) + " " + (aim[1] - LW / 2).toFixed(2) + " " + LW + " " + LW);
          const d = D.board.hit(aim[0], aim[1]);
          lpl.textContent = (d.n === 0 ? T("Off the board", "Naast het bord") : D.co.label(d)) + (blk ? T(" · blocked", " · bezet") : "");
          lpl.classList.toggle("blk", blk);
          if(br.win && !lastWin){ buzz(6); call("sfx", "ready", []); }
        }
        lastWin = hold ? br.win : 0;
      }
      const unit = () => 480 / svg.getBoundingClientRect().width;
      const clampAim = a => { const r = Math.hypot(a[0], a[1]); return r > 226 ? [a[0] * 226 / r, a[1] * 226 / r] : a; };
      /* the loupe sits above the finger, or beside it near the top of the screen */
      function placeLoupe(cx, cy){
        const box = mb.getBoundingClientRect(), S = lp.offsetWidth || 136, gap = 112, vw = document.documentElement.clientWidth;
        let x = cx, y = cy - gap;
        if(y - S / 2 < 6){ y = Math.max(cy, 6 + S / 2); x = cx + (cx < vw / 2 ? gap : -gap); }
        x = Math.max(S / 2 + 4, Math.min(vw - S / 2 - 4, x));
        lp.style.left = (x - box.left - S / 2) + "px"; lp.style.top = (y - box.top - S / 2) + "px";
      }
      /* when the finger really moved: the event's own clock, as the handler can run 100 ms late
         (a browser on another clock falls back to now) */
      const evT = e => { const now = performance.now(), t = e.timeStamp; return t > 0 && t <= now && now - t < 2000 ? t : now; };
      mb.addEventListener("contextmenu", e => e.preventDefault());
      mb.addEventListener("pointerdown", e => {
        if(phase !== "throw" || hold) return;
        e.preventDefault(); try { mb.setPointerCapture(e.pointerId); } catch(x){}
        const mouse = e.pointerType === "mouse", now = performance.now();
        if(!locked) aim = clampAim(D.board.toMM(svg, e.clientX, e.clientY));
        hold = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, a: aim.slice(), id: e.pointerId, gain: mouse ? (locked ? 0.5 : 1) : 0.4, hist: [], t0: evT(e), first: free ? H.K.FIRST : H.firstStill(grade, stOf(pl[turn])), moved: now, tick: now, rest: 0 };
        hold.hist.push([now, e.clientX, e.clientY, aim[0], aim[1]]);
        lsvg.querySelector(".darts").innerHTML = svg.querySelector(".darts").innerHTML;
        lp.hidden = false; placeLoupe(e.clientX, e.clientY);
        arena("event", "hold", { on: true });
      });
      mb.addEventListener("pointermove", e => {
        if(!hold || e.pointerId !== hold.id) return;
        const u = unit() * hold.gain;
        aim = clampAim([hold.a[0] + (e.clientX - hold.x) * u, hold.a[1] + (e.clientY - hold.y) * u]);
        const now = performance.now();
        /* sliding (fine-tuning in the loupe) doesn't tire the arm */
        if(Math.hypot(e.clientX - hold.lx, e.clientY - hold.ly) > 1.5){ hold.moved = now; hold.lx = e.clientX; hold.ly = e.clientY; }
        hold.hist.push([now, e.clientX, e.clientY, aim[0], aim[1]]);
        while(hold.hist.length > 2 && hold.hist[1][0] < now - 400) hold.hist.shift();
        placeLoupe(e.clientX, e.clientY);
      });
      const up = e => {
        if(!hold || e.pointerId !== hold.id) return;
        /* a quick flick up at the end throws a bit harder, but never moves the aim */
        const now = performance.now(), h = hold.hist;
        let base = h[0];
        for(const x of h){ if(x[0] <= now - 150) base = x; }
        const rise = base[2] - e.clientY, flick = rise > 30 && Math.abs(e.clientX - base[1]) < rise && now - base[0] < 450;
        if(flick) aim = [base[3], base[4]];
        const at = evT(e), hs = { b: Math.max(0, at - hold.t0) / 1000, rest: hold.rest, first: hold.first };
        hold = null; lp.hidden = true; arena("event", "hold", { on: false });
        if(phase === "throw") human(flick, hs, at);
      };
      mb.addEventListener("pointerup", up);
      mb.addEventListener("pointercancel", () => { hold = null; lp.hidden = true; arena("event", "hold", { on: false }); });

      /* the ring as it stood at the release stays a moment and the dart lands in it, so a good throw
         that misses shows as one */
      let spot = null;
      function showRing(r){
        if(spot) spot.remove();
        const g = spot = document.createElementNS(NS, "g");
        g.setAttribute("class", "spot s" + r.clean);
        g.setAttribute("transform", "translate(" + r.at[0].toFixed(2) + " " + r.at[1].toFixed(2) + ")");
        g.innerHTML = '<circle r="' + r.ring.toFixed(2) + '"/>';
        svg.appendChild(g);
        setTimeout(() => g.remove(), 1300);
      }

      /* ---------- the big moments: the 180 chase and the match dart ---------- */
      const chy = $("#chy");
      let heart = 0;
      stopChase = () => { if(heart){ clearInterval(heart); heart = 0; } if(pl[turn].nine && phase !== "after"){ chy.textContent = T("Nine-dart watch", "Negendarter in zicht"); chy.className = "m-chy show nine"; } else chy.className = "m-chy"; mb.classList.remove("zoom"); chase = null; };
      function startChase(kind, n){
        if(chase) return;
        const p = pl[turn];
        chase = { kind, n, name: p.name };
        chy.textContent = kind === "max" ? T("For the maximum", "Voor de 180") : T("Match dart", "Matchpijl");
        chy.className = "m-chy show " + kind;
        arena("event", kind === "max" ? "chase" : "matchdart", { name: p.name });
        if(kind === "match") caller("moment", "matchdart", { name: p.name, cpu: p.cpu, left: p.left });
        D.sfx.heart(); heart = setInterval(() => { if(alive) D.sfx.heart(); }, 750);
      }
      /* before a dart: is this the third dart after two T20s (T19 T19 can't be a maximum), or a match dart? */
      function chaseCheck(){
        const p = pl[turn];
        if(chase) return;
        if(visit.length === 2 && visit.every(d => d.m === 3 && d.n === 20)) startChase("max", 20);
        else if(atDouble(p.left) && p.legs + 1 >= need && D.co.route(p.left).length === 1) startChase("match");
      }
      /* the slow-motion zoom on the bed, only after the release */
      function zoomTo(n){
        if(calm()) return;
        const [x, y] = D.board.target({ m: 3, n });
        svg.style.transformOrigin = ((x + 240) / 480 * 100).toFixed(1) + "% " + ((y + 240) / 480 * 100).toFixed(1) + "%";
        mb.classList.remove("unzoom"); mb.classList.add("zoom");
      }
      function unzoom(ms){ later(() => { mb.classList.add("unzoom"); mb.classList.remove("zoom"); later(() => mb.classList.remove("unzoom"), 400); }, ms); }

      /* ---------- one dart ---------- */
      function shake(){ svg.classList.remove("shake"); void svg.getBoundingClientRect(); svg.classList.add("shake"); later(() => svg.classList.remove("shake"), 260); }
      function pop(pt, d, x, c){
        const e = document.createElement("div"), v = D.co.val(d), off = c && c.host != null;
        e.className = "m-pop" + (d.robin ? " robin" : d.bo ? " bo" : d.n === 0 ? " miss" : d.m === 3 || (d.n === 25 && d.m === 2) ? " big" : "");
        e.style.left = Math.max(12, Math.min(88, (pt[0] + 240) / 480 * 100)) + "%"; e.style.top = ((pt[1] + 240) / 480 * 100) + "%";
        e.innerHTML = (d.robin ? "<b>Robin Hood!</b><span>" + T("in the back of the dart", "in de achterkant van de pijl") + "</span>"
          : d.bo ? "<b>" + (off ? T("Off a dart!", "Op een pijl!") : T("Bounce-out!", "Eruit gestuiterd!")) + "</b>"
          : "<b>" + D.co.label(d) + "</b>" + (d.m > 1 || d.n === 25 ? "<span>" + v + "</span>" : "") + (off ? '<span class="dfl">' + T("off a dart", "via een pijl") + "</span>" : "")) +
          (x.off == null ? "" : '<i class="tag t' + x.clean + '">' + (x.clean === 2 ? "PERFECT" : x.clean ? "GOOD" : x.off < 0 ? T("EARLY", "TE VROEG") : T("LATE", "TE LAAT")) + "</i>") +
          (x.clean === 2 && x.want && !d.robin && !d.bo && !same(d, x.want) ? '<span class="unl">' + T("Unlucky", "Pech") + "</span>" : "");
        mb.appendChild(e);
        setTimeout(() => e.remove(), 1100);
      }
      /* throw: the dart flies in (raw = where it went, c = after any dart in the bed), then lands */
      function throwDart(p, raw, c, ms, x, next){
        const dbl = atDouble(p.left);
        if(dbl) p.atD++;
        svg.querySelectorAll(".bed.tgt").forEach(e => e.remove());
        D.sfx.whoosh(x.slow);
        const host = c.robin ? visitPts[c.host] : null;
        const fin = c.bo || c.robin ? { m: 1, n: 0 } : D.board.hit(c.pt[0], c.pt[1]);
        const stop = !c.bo && !c.robin && (fin.m === 3 || fin.n === 25) && !calm() ? 70 : 0;
        const opts = { ms, slow: x.slow, bounce: c.bo, deflect: !c.bo && !c.robin && c.defl ? c.pt : null, robin: host && host.el && host.el._pos, stop };
        if(x.slow && chase && chase.kind === "max") zoomTo(chase.n);
        const at = opts.deflect || c.bo ? raw : c.pt;
        let dartEl = null;
        dartEl = D.board.throwAt(svg, at[0], at[1], visit.length + 1, opts, () => { if(alive) next(land(p, c, fin, x, dbl, dartEl, stop)); });
      }
      function land(p, c, fin, x, dbl, dartEl, stop){
        const d = c.bo ? { m: 1, n: 0, bo: true } : c.robin ? { m: 1, n: 0, robin: true } : fin;
        visit.push(d); p.darts++; p.legDarts++;
        if(c.bo) p.bo++;
        if(c.host != null && !c.robin) p.offDart++;
        if(c.robin) p.robin++;
        if(!c.bo) visitPts.push({ pt: c.pt, robin: !!c.robin, el: dartEl });
        p.hits.push([r1(c.pt[0]), r1(c.pt[1]), c.bo ? "BO" : c.robin ? "RH" : D.co.label(d)]);
        const kind = d.n === 0 ? "miss" : d.n === 25 ? "bull" : d.m === 3 ? "treble" : d.m === 2 ? "double" : "single";
        if(c.bo){ D.sfx.tink(c.host != null ? 0.7 : 1); buzz([10, 30, 10, 30, 10]); caller("moment", "bounce", { name: p.name, cpu: p.cpu }); }
        else if(c.robin){ D.sfx.tink(0.8); D.sfx.thud("single"); buzz([20, 40, 20]); caller("moment", "robin", { name: p.name, cpu: p.cpu }); arena("event", "robin", { name: p.name }); }
        else {
          D.sfx.thud(kind);
          if(kind !== "double" && kind !== "miss" && D.board.wire(c.pt[0], c.pt[1]) < 1.2) D.sfx.tink(0.2);
          buzz(kind === "treble" || kind === "bull" ? 18 : kind === "double" ? [12, 40, 12] : kind === "single" ? 8 : 0);
          D.board.light(svg, d, "flash", 750);
        }
        const show = () => { if(!alive) return; if(!c.bo && !c.robin && !(chase && x.slow)) shake(); pop(c.pt, d, x, c); };
        if(stop) later(show, stop); else show();
        arena("event", "dart", { label: lab(d), score: D.co.val(d) });
        const st = D.co.play(visitStart, visit);
        if(st.state !== "bust") p.left = st.state === "out" ? 0 : st.left;
        /* nerves: every dart at a double that doesn't win the leg */
        if(!p.cpu && dbl && st.state !== "out") p.missD = Math.min(3, p.missD + 1);
        board();
        if(st.state === "out") return endVisit(p, "out");
        if(st.state === "bust") return endVisit(p, "bust");
        if(visit.length === 3) return endVisit(p, "done");
        if(chase && x.slow){ stopChase(); }
        return null;
      }
      /* a dart that doesn't count (the guided throw, the bull-up): the real hand and release, a
         steady hand, no question, nothing in the stats. after(release, bed) runs when it has landed */
      function freeDart(after){
        grade = 0; ph = Math.random() * 6.28; t0 = performance.now();
        free = after; phase = "throw"; $("#ac").innerHTML = ""; tag();
      }
      function looseDart(flick, hs, at){
        const p = pl[turn], after = free;
        free = null; phase = "flying"; locked = null;
        const r = H.release(aim, (at - t0) / 1000, grade, ph, hs, stOf(p)), d = D.board.hit(r.pt[0], r.pt[1]);
        showRing(r);
        if(r.clean === 2){ D.sfx.clean(2); buzz([8, 30, 8]); } else if(r.clean === 1){ D.sfx.clean(1); buzz(8); }
        D.sfx.whoosh();
        D.board.throwAt(svg, r.pt[0], r.pt[1], turn + 1, { ms: flick ? 170 : 230 }, () => {
          if(!alive) return;
          D.sfx.thud(d.n === 0 ? "miss" : d.n === 25 ? "bull" : d.m === 3 ? "treble" : d.m === 2 ? "double" : "single");
          shake(); pop(r.pt, d, r); after(r, d);
        });
      }
      function human(flick, hs, at){
        if(free) return looseDart(flick, hs, at);
        const p = pl[turn], s = (at - t0) / 1000, st = stOf(p);
        phase = "flying"; $("#ac").querySelectorAll("button").forEach(b => b.disabled = true);
        const r = H.release(aim, s, grade, ph, hs, st), up = r.clean === 2 && H.steady(grade) !== grade, want = D.board.hit(aim[0], aim[1]);
        showRing(r);
        lastRel = { clean: r.clean, off: r.off, lag: performance.now() - at, b: hs.b, first: hs.first };
        call("timing", "add", [r.off, lastRel.lag, r.clean, grade]); if($("#tm")) $("#tm").textContent = D.timing.line();
        if(r.clean === 2){ p.perfect++; D.sfx.clean(2); buzz([8, 30, 8]); } else if(r.clean === 1){ p.good++; D.sfx.clean(1); buzz(8); }
        if(r.clean) visitClean++; if(r.clean === 2) visitPerf++;
        const bo = H.bounce(r.pt, grade), c = bo ? { pt: r.pt, bo: true } : H.collide(r.pt, visitPts);
        const slow = !!chase, ms = chase ? (chase.kind === "max" ? (calm() ? 300 : 650) : 400) : flick ? 170 : 230;
        if(heart){ clearInterval(heart); heart = 0; }
        throwDart(p, r.pt, c, ms, { clean: r.clean, off: r.off, slow, want }, res => {
          if(res === null) later(() => { phase = "throw"; if(up) grade = H.steady(grade); keepAim(p); chips(); hint(); finish(); tag(up); chaseCheck(); }, 380);
        });
      }

      /* ---------- before the first visit ---------- */
      /* a player's first match: one guided throw, no question, then the match */
      function warmUp(){
        const co = $("#coach"), T20 = { m: 3, n: 20 };
        const say = (lbl, txt) => { co.hidden = false; co.innerHTML = "<small>" + lbl + "</small><b>" + txt + "</b>"; };
        const held = () => say(T("Practice dart", "Oefenpijl"), T("Watch the ring. Let go when it turns gold.", "Let op de ring. Laat los als hij goud wordt."));
        visit = []; D.board.clear(svg); board();
        arena("event", "turn", { name: pl[0].name, cpu: false });
        D.board.light(svg, T20, "tgt", 0);
        say(T("Practice dart · it doesn’t count", "Oefenpijl · telt niet mee"), T("Touch the board and keep your finger down.", "Raak het bord aan en houd je vinger erop."));
        mb.addEventListener("pointerdown", held, { once: true });
        freeDart(r => {
          co.hidden = true; svg.querySelectorAll(".bed.tgt").forEach(x => x.remove());
          later(() => {
            const sh = $("#sheet"); sh.hidden = false; sh.className = "sheet choose pass";
            sh.innerHTML = '<p class="lbl">' + T("Practice dart", "Oefenpijl") + '</p><p class="pass-n">' + (r.clean === 2 ? T("Perfect", "Perfect") : r.clean ? T("Good", "Good") : T("Nearly", "Bijna")) + '</p><p class="lead">' +
              (r.clean ? "" : T("Let go while the ring is gold. ", "Laat los terwijl de ring goud is. ")) + T("In the match every visit starts with a question: a right answer steadies your hand, a wrong one shakes it.", "In de match begint elke beurt met een vraag: goed maakt je hand vast, fout laat hem trillen.") +
              '</p><div class="row"><button class="go ghost" id="wa">' + T("Once more", "Nog een keer") + '</button><button class="go" id="wg">Game on</button></div>';
            $("#wa").onclick = () => { sh.hidden = true; warmUp(); };
            $("#wg").onclick = () => { sh.hidden = true; beginVisit(); };
          }, 900);
        });
      }
      /* a friend match: one dart each at the bull, the closest throws first. The first dart stays
         in the board, so the second thrower sees what to beat */
      function bullUp(){
        const dist = [];
        const one = i => {
          turn = i; visit = []; board();
          arena("event", "turn", { name: pl[i].name, cpu: false });
          chy.textContent = T("Bull-up · ", "Bull-up · ") + pl[i].name; chy.className = "m-chy show";
          locked = { m: 2, n: 25 }; aim = D.board.target(locked).slice();
          $("#hint").textContent = T("Closest to the bull throws first. Hold anywhere, let go when the ring turns gold.", "Wie het dichtst bij de bull zit, begint. Houd je vinger op het bord, laat los als de ring goud wordt.");
          freeDart(r => {
            dist[i] = Math.max(0.1, r1(Math.hypot(r.pt[0], r.pt[1])));
            chy.className = "m-chy"; $("#hint").textContent = "";
            later(() => dist[1] ? decide() : pass(1), 1100);
          });
        };
        const pass = i => {
          const sh = $("#sheet"); phase = "pass"; sh.hidden = false; sh.className = "sheet choose pass";
          sh.innerHTML = '<p class="lbl">' + T("Pass the phone", "Telefoon doorgeven") + '</p><p class="pass-n">' + esc(pl[i].name) + '</p><p class="lead">' + (dist[0] ? T("to throw for the bull. Beat <b>", "gooit om de bull. Versla <b>") + dist[0] + " mm</b>" : T("Dead level: throw again", "Precies gelijk: nog een keer")) + '</p><button class="go" id="ok">' + T("I’m ready", "Ik sta klaar") + "</button>";
          $("#ok").onclick = () => { sh.hidden = true; one(i); };
        };
        const decide = () => {
          /* dead level: throw again */
          if(dist[0] === dist[1]){ D.board.clear(svg); dist.length = 0; return pass(0); }
          const w = dist[0] < dist[1] ? 0 : 1, b = $("#ban");
          phase = "pass"; b.hidden = false;
          b.innerHTML = '<p class="lbl">' + T("Bull-up", "Bull-up") + '</p><p class="pass-n">' + esc(pl[w].name) + '</p><p class="lead">' + T("throws first · <b>", "gooit eerst · <b>") + dist[w] + " mm</b> v " + dist[1 - w] + ' mm</p><button class="go" id="nl">Game on</button>';
          $("#nl").onclick = () => {
            b.hidden = true; starter = turn = w; handOver = w === 0;
            caller("walkon", pl[w].name, { best: BEST, start: pref.start, opp: pl[1 - w].name });
            beginVisit();
          };
        };
        D.board.clear(svg); one(0);
      }

      /* ---------- visits ---------- */
      function beginVisit(){
        const p = pl[turn];
        visit = []; visitStart = p.left; visitPts = []; visitClean = 0; visitPerf = 0; locked = null; stopChase(); D.board.clear(svg); board();
        keep({ q: resumeQ });
        $("#ac").innerHTML = ""; $("#ht").className = "handtag"; $("#fin").innerHTML = ""; $("#fin").className = "m-fin";
        arena("event", "turn", { name: p.name, cpu: p.cpu });
        if(onFinish(p.left)) caller("require", p.name, p.left);
        /* after two 180s: the nine-dart watch for the whole third visit */
        if(p.nine){ chy.textContent = T("Nine-dart watch", "Negendarter in zicht"); chy.className = "m-chy show nine"; arena("event", "nine", { name: p.name }); }
        if(p.cpu){
          phase = "cpu"; $("#hint").textContent = T(L(OP.nick) + " is throwing…", L(OP.nick) + " gooit…");
          if(!p.form) p.form = H.oppLeg(OP);
          const form = H.oppVisit(OP, p.form);
          finish();
          const one = () => {
            const k = 3 - visit.length, t = H.cpuAim(p.left, k, OP), other = pl[1 - turn];
            const pressure = onFinish(other.left) || (atDouble(p.left) && p.legs + 1 >= need);
            const go = () => {
              const r = H.cpuThrow(t, OP, { form, inBoard: visitPts, pressure }), slow = !!chase;
              if(heart){ clearInterval(heart); heart = 0; }
              throwDart(p, r.raw, r, slow ? (chase.kind === "max" && !calm() ? 650 : 400) : 260, { slow }, res => { if(res === null) later(one, OP.tempo); });
            };
            chaseCheck();
            if(chase) later(go, 1100); else go();
          };
          later(one, 800);
          return;
        }
        if(mode) return ask(mode.tier());
        /* carrying on after the question was answered: the same hand, no new question */
        if(resumeQ){
          const r = resumeQ; resumeQ = null;
          grade = r.grade; p.tier = r.tier || p.tier;
          return throwPhase();
        }
        const other = pl[1 - turn], pass = !other.cpu && (handOver || pl.some(x => x.darts > 0));
        handOver = false;
        choose(p, pass);
      }
      /* pick the question tier (one tap), with the pass-the-phone sheet in a friend match */
      function choose(p, pass){
        if(pref.tier !== "pick" && !pass) return ask(pref.tier);
        phase = pass ? "pass" : "choose";
        $("#hint").textContent = "";
        const sh = $("#sheet"), pressure = onFinish(p.left), r = pressure && D.co.show(p.left);
        sh.hidden = false; sh.className = "sheet choose" + (pass ? " pass" : "") + (pressure ? " pressure" : "");
        sh.innerHTML = (pass ? '<p class="lbl">' + T("Pass the phone", "Telefoon doorgeven") + '</p><p class="pass-n">' + esc(p.name) + '</p><p class="lead">' + T("to the oche, needs <b>", "aan de oche, nog <b>") + p.left + "</b></p>"
            : '<p class="lbl">' + esc(p.name) + T(", pick your question · needs ", ", kies je vraag · nog ") + p.left + "</p>") +
          (pressure ? '<div class="pq"><span>' + T("On a finish", "Op een finish") + "</span><b>" + p.left + "</b><em>" + r.map(D.co.label).join(" › ") + "</em></div>" : "") +
          (pref.tier === "pick" ? (pass ? '<p class="lbl tq">' + T("Pick your question", "Kies je vraag") + "</p>" : "") + '<div class="tiers">' + H.TIERS.map(t => '<button data-t="' + t + '" class="tier t-' + t + (t === p.tier ? " last" : "") + '"><b>' + L(TIER[t].n) + "</b><small>" + L(TIER[t].say) + "</small></button>").join("") + "</div>"
            : '<button class="go" id="ok">' + T("I’m ready", "Ik sta klaar") + "</button>");
        sh.querySelectorAll(".tiers button").forEach(b => b.onclick = () => {
          const t = b.dataset.t; p.tier = t; pref.last[p.idx] = t; savePref(); D.sfx.tick(); ask(t);
        });
        const ok = sh.querySelector("#ok"); if(ok) ok.onclick = () => ask(pref.tier);
      }
      function ask(tier){
        const p = pl[turn], pressure = onFinish(p.left), r = pressure && D.co.show(p.left);
        let q = mode ? mode.question() : D.qs.pick("alles", tier, 1, "darts")[0];
        if(!q) q = D.qs.pick("alles", "mix", 1, "darts")[0];
        phase = "question";
        $("#hint").textContent = "";
        if(pressure) p.pq++;
        const sh = $("#sheet");
        sh.hidden = false; sh.className = "sheet" + (pressure ? " pressure" : "");
        sh.innerHTML = '<div class="clock"><i id="qbar"></i></div>' +
          (pressure ? '<div class="pq"><span>' + T("Pressure question", "Drukvraag") + "</span><b>" + p.left + "</b><em>" + r.map(D.co.label).join(" › ") + "</em></div>" : "") +
          '<p class="lbl"><i class="tb t-' + tier + '">' + L(TIER[tier].n) + "</i>" + esc(p.name) + (pressure ? T(", on a finish", ", op een finish") + (p.missD ? T(": a right answer calms the nerves", ": goed antwoord kalmeert de zenuwen") : "") : T(" · needs ", " · nog ") + p.left) + '</p><p class="q">' + esc(q.q) + '</p><div class="answers">' +
          q.opts.map((o, k) => '<button data-k="' + k + '"><i>' + "ABCD"[k] + "</i><span>" + esc(o) + "</span></button>").join("") + '</div><div class="verdict-h" id="vh"></div>';
        const bar = $("#qbar");
        let done = false;
        /* the clock stops while DART is out of sight (BALL hid the frame, or the phone another app): clock.js */
        if(qc) qc.stop();
        const clk = qc = D.clock(QTIME * 1000, () => { if(alive) answer(-1); }, { bar });
        const answer = k => {
          if(done) return; done = true;
          /* freeze the clock where it is */
          clk.stop(); bar.dataset.done = "1";
          const pick = k >= 0 ? q.opts[k] : null;
          const ans = pick === q.a ? 0 : pick == null ? 3 : Math.min(3, 1 + Math.max(0, q.o.indexOf(pick)));
          grade = H.gradeFor(tier, ans);
          bar.parentNode.classList.add(ans === 0 ? "ok" : "no");
          p.qAll++; p.right = ans === 0;
          const calmed = pressure && ans === 0 && p.missD > 0;
          if(ans === 0){ p.qRight++; if(pressure){ p.pqRight++; p.missD = 0; } }
          /* momentum: a close or off answer costs a pip, a wrong or late one wipes it */
          if(ans === 3) p.mom = 0; else if(ans > 0) p.mom = Math.max(0, p.mom - 1);
          sh.querySelectorAll(".answers button").forEach((b, j) => { b.disabled = true; if(q.opts[j] === q.a) b.classList.add("right"); else if(j === k) b.classList.add("wrong", "g" + Math.min(3, ans)); });
          const Hd = H.HANDS[grade];
          const say = tier === "hard" && ans > 0 ? T("A hard one missed: the yips.", "Een moeilijke gemist: bibberen.") : tier === "easy" && ans === 0 ? T("Right, but an easy one: a slight tremble.", "Goed, maar een makkelijke: licht trillend.") : L(Hd.say);
          $("#vh").innerHTML = '<b class="h' + grade + '">' + L(Hd.name) + "</b><span>" + (pick == null ? T("Too late. ", "Te laat. ") : "") + say + (grade === 3 ? T(" A PERFECT shakes it off.", " Een PERFECT schudt het af.") : "") + (calmed ? T(" The nerves are gone.", " De zenuwen zijn weg.") : "") + (ans ? T(" It was: ", " Goed was: ") + esc(q.a) + "." : "") + "</span>";
          if(ans === 0){ D.sfx.good(); buzz(10); } else { D.sfx.bad(); buzz([30, 40, 30]); }
          keep({ q: { grade, tier } });
          later(() => throwPhase(), ans === 0 ? 1100 : 1700);
        };
        sh.querySelectorAll(".answers button").forEach(b => b.onclick = () => answer(+b.dataset.k));
      }
      function throwPhase(){
        $("#sheet").hidden = true;
        ph = Math.random() * 6.28; t0 = performance.now();
        phase = "throw"; tag(); chips(); hint(); finish(); chaseCheck();
      }
      function endVisit(p, how){
        phase = "after"; $("#ac").innerHTML = ""; finish();
        /* no stale texts under the stings */
        $("#hint").textContent = ""; $("#ht").className = "handtag";
        const wasChase = chase && chase.kind === "max";
        if(heart){ clearInterval(heart); heart = 0; }
        chy.className = "m-chy";
        const total = how === "bust" ? 0 : visitStart - p.left;
        if(how === "bust") p.left = visitStart;
        p.scored += total; p.dDone += visit.length; p.last = how === "bust" ? 0 : total;
        if(total === 180) p.n180++; else if(total >= 140) p.n140++;
        /* momentum: a right answer plus two clean releases is a pip; three = on fire */
        if(!p.cpu && p.right && visit.length && visitPerf === visit.length) p.pv++;
        if(!p.cpu && p.right && visitClean >= 2){
          const was = p.mom; p.mom = Math.min(3, p.mom + 1);
          if(p.mom === 3 && was < 3) arena("event", "fire", { name: p.name });
        }
        board();
        arena("event", "visit", { total, name: p.name });
        caller("visit", p.name, total, { cpu: p.cpu, bust: how === "bust", left: p.left });
        /* the visit total, over the lower part of the board (not over the treble you threw at) */
        const v = $("#vis"), br = svg.getBoundingClientRect();
        if(br.height) v.style.top = Math.round(br.top + br.height * 0.74) + "px";
        v.className = "visit show" + (total === 180 ? " max" : how === "bust" ? " bust" : "");
        v.innerHTML = how === "bust" ? "<b>Bust</b>" : "<b>" + total + "</b>" + (total === 180 ? "<span>One hundred and eighty!</span>" : how === "out" ? "<span>Game shot!</span>" : "");
        later(() => { v.className = "visit"; }, 1300);
        if(wasChase){ if(total === 180) unzoom(900); else { D.sfx.aww(); arena("event", "aww", { name: p.name }); unzoom(150); } }
        chase = null;
        if(total === 180){ caller("moment", "180", { name: p.name, cpu: p.cpu }); arena("event", "180", { name: p.name }); buzz([30, 60, 30, 60, 120]); }
        else if(how === "bust"){ p.busts++; caller("moment", "bust", { name: p.name, cpu: p.cpu }); arena("event", "bust", { name: p.name }); buzz(80); }
        /* two 180s to open a 501 leg: the nine-dart watch */
        if(p.start === 501 && how === "done" && p.legDarts === 6 && p.left === 141){ p.nine = true; caller("moment", "nine", { name: p.name, cpu: p.cpu }); }
        else if(p.legDarts > 6) p.nine = false;
        const more = !mode || mode.visit(p, how, visit.length);
        if(how === "out"){
          const match = p.legs + 1 >= need;
          /* the match is over: nothing to carry on (end() records it). A leg: kept as the next one starts */
          if(!mode){ if(match) clearLive(); else keepNextLeg(); }
          p.hiCo = Math.max(p.hiCo, visitStart); p.legs++;
          p.legWon.push(p.legDarts); p.checkouts.push([visitStart, D.co.label(visit[visit.length - 1])]);
          caller("moment", "gameshot", { name: p.name, score: visitStart, leg, match });
          if(p.start === 501 && p.legDarts === 9) caller("moment", "ninedarter", { name: p.name, cpu: p.cpu });
          buzz([20, 40, 20, 40, 200]);
          arena("event", "checkout", { score: visitStart, name: p.name, cpu: p.cpu });
          if(!mode) arena("event", "leg", { name: p.name, legs: [pl[0].legs, pl[1].legs] });
          return later(() => legOver(p), 1500);
        }
        if(!more) return later(() => end(p), 1500);
        if(!mode) keep({ turn: 1 - turn });
        later(() => { turn = mode ? 0 : 1 - turn; beginVisit(); }, p.cpu ? 1500 : 1700);
      }
      function legOver(w){
        if(w.legs >= need) return end(w);
        const ban = $("#ban"); ban.hidden = false;
        ban.innerHTML = '<p class="lbl">Leg ' + leg + '</p><p class="pass-n">' + esc(w.name) + '</p><p class="lead">' + T("checks out. Legs <b>", "gooit hem uit. Stand <b>") + pl[0].legs + "–" + pl[1].legs + '</b></p><button class="go" id="nl">' + T("Next leg", "Volgende leg") + "</button>";
        $("#nl").onclick = () => {
          ban.hidden = true; leg++; starter = 1 - starter; turn = starter;
          pl.forEach(p => { p.left = p.start; p.last = null; p.legDarts = 0; p.missD = 0; p.mom = 0; p.form = null; p.nine = false; });
          beginVisit();
        };
      }
      function end(w){
        stopAll(); stopChase(); phase = "over";
        if(!mode) clearLive();
        if(mode){ arena("unmount"); return mode.end(w); }
        arena("event", "match", { name: w.name, cpu: w.cpu }); arena("unmount");
        const human = pl.filter(p => !p.cpu), pbs = [];
        human.forEach(p => {
          if(p.darts < 9) return;
          const old = D.store.rec(p.idx, "m501"), v = r1(avg(p));
          if(D.store.result("m501", v, p.idx)) pbs.push({ name: p.name, old: old && old.best, v });
        });
        const res = call("progress", "record", [{ mode: "501", start: pref.start, best: BEST, opponent: OP ? { id: OP.id, name: OP.name, nick: OP.nick[0], level: ["easy", "medium", "hard", "expert", "expert"][OP.lvl] } : null, when: Date.now(),
          players: pl.map(p => ({ idx: p.idx, name: p.name, cpu: p.cpu, start: p.start, won: p === w, legs: p.legs, darts: p.darts, scored: p.scored, avg: r1(avg(p)), n180: p.n180, n140: p.n140, hiCo: p.hiCo,
            coHits: p.legs, coDarts: p.atD, qRight: p.qRight, qAll: p.qAll, pressRight: p.pqRight, pressAll: p.pq, perfect: p.pv, perfectReleases: p.perfect, good: p.good, hits: p.hits,
            legDarts: p.legWon, checkouts: p.checkouts, robin: p.robin, busts: p.busts, bounce: p.bo, offDart: p.offDart })) }]);
        const won = !w.cpu && w.idx === D.store.me;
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

      /* ---------- keeping the match (round 12): see LIVE at the top ---------- */
      const plain = p => Object.assign({}, p, { hits: p.hits.slice(-120), form: p.form ? Object.assign({}, p.form) : null });
      function keep(over){
        if(mode) return;
        try {
          const s = { v: 1, t: Date.now(), game, id: matchId, pref: { vs: pref.vs, opp: pref.opp, friend: pref.friend, best: pref.best, fbest: pref.fbest, start: pref.start, tier: pref.tier, clock: pref.clock, hcap: pref.hcap },
            pl: pl.map(plain), leg, starter, turn, q: null };
          localStorage.setItem(LIVE, JSON.stringify(Object.assign(s, over)));
        } catch(e){}
      }
      /* a leg won: kept as the next leg starts, so a reload can't play the winning visit again */
      const keepNextLeg = () => keep({ leg: leg + 1, starter: 1 - starter, turn: 1 - starter,
        pl: pl.map(p => Object.assign(plain(p), { left: p.start, last: null, legDarts: 0, missD: 0, mom: 0, form: null, nine: false })) });

      /* ---------- to BALL (round 12): the finish for Your games and the Quiz table, and the share picture ----------
         XP for BALL's table, from the player on this phone: 40 to play, 10 a right answer, 20 a leg, and a win 60 plus 25
         a level of the character beaten (most 300; a friend match has no level) */
      function xpFor(p, won){ return Math.min(game === "quick" ? 200 : 400, 40 + 10 * p.qRight + 20 * p.legs + (won ? 60 + (OP ? 25 * OP.lvl : 0) : 0)); }
      function toBall(w){
        const me = pl.find(p => !p.cpu && p.idx === D.store.me) || pl[0], other = pl.find(p => p !== me), won = w === me;
        D.ball.log(game, { score: me.legs, max: need, won, mode: OP ? "cpu" : "friend", level: OP ? OP.id : null, xp: xpFor(me, won), id: matchId,
          detail: { vs: OP ? L(OP.nick) : other.name } });
        D.ball.event("game_finish", { game, won, legs_for: me.legs, legs_against: other.legs, opp: OP ? OP.id : "friend", start: pref.start, best: BEST,
          avg: r1(avg(me)), right: me.qRight, asked: me.qAll });
      }
      const coPct = p => p.atD ? Math.round(p.legs / p.atD * 100) : null;
      const cardOf = w => ({ head: (game === "quick" ? T("Quick match", "Snelle match") : "501 Match") + " · " + (BEST > 1 ? "Best of " + BEST : T("One leg", "Eén leg")) + " · " + pref.start,
        verdict: w.name + T(" wins", " wint") + (OP ? " · " + L(OP.nick) : ""), lost: !!w.cpu,
        players: pl.map(p => ({ name: p.name, legs: p.legs, avg: p.darts ? avg(p) : 0, n180: p.n180, hiCo: p.hiCo, co: coPct(p) })),
        foot: T("Questions right ", "Vragen goed ") + pl.filter(p => !p.cpu).map(p => p.qRight + "/" + p.qAll).join(" · ") });
      const shareLine = w => "DART · " + pl[0].name + " " + pl[0].legs + "–" + pl[1].legs + " " + pl[1].name + " · " + pref.start + (pl[0].darts ? T(" · avg ", " · gem ") + avg(pl[0]).toFixed(1) : "");

      /* for tests and tuning: a read-only peek at the throw */
      D.matchDbg = { get phase(){ return phase; }, get grade(){ return grade; }, get turn(){ return turn; }, get free(){ return !!free; }, get best(){ return BEST; }, get hold(){ return hold && { t0: hold.t0, id: hold.id, first: hold.first }; }, get lastRelease(){ return lastRel; },
        get hand(){ return H.mods(grade, stOf(pl[turn])); }, get st(){ return stOf(pl[turn]); }, get chase(){ return chase && chase.kind; },
        get players(){ return pl.map(p => ({ name: p.name, start: p.start, darts: p.darts, left: p.left, mom: p.mom, missD: p.missD, perfect: p.perfect, good: p.good, tier: p.tier })); },
        get visitPts(){ return visitPts.map(v => v.pt); }, get aim(){ return aim.slice(); } };

      /* a mode goes straight to the first visit, and so does a match carried on */
      if(mode || snap){ board(); cancelAnimationFrame(raf); loop(); return beginVisit(); }
      /* walk-on, then the first visit */
      const ban = $("#ban"); ban.hidden = false; ban.className = "banner walk";
      const low = pl[0].start < pl[1].start ? pl[0] : pl[1].start < pl[0].start ? pl[1] : null;
      ban.innerHTML = '<p class="lbl">' + (BEST > 1 ? "Best of " + BEST + " legs" : T("One leg", "Eén leg")) + " · " + pref.start + '</p><p class="pass-n" style="--pc:var(--p' + (pl[0].cpu ? 2 : pl[0].idx % 3) + ')">' + esc(pl[0].name) + '</p><p class="vs">vs</p><p class="pass-n" style="--pc:var(--p' + (pl[1].cpu ? 2 : pl[1].idx % 3) + ')">' + esc(pl[1].name) + "</p>" +
        (OP ? '<p class="w-nick">“' + esc(L(OP.nick)) + "” · " + OP.flag + " · " + T("avg ~", "gem ~") + OP.avg + '</p><p class="w-tell">' + esc(L(OP.tell)) + "</p>" : "") +
        (low ? '<p class="w-tell">' + esc(low.name) + T(" starts on ", " begint op ") + low.start + "</p>" : "") +
        '<button class="go" id="gl">Game on</button>';
      arena("event", "walkon", { a: pl[0].name, b: pl[1].name, nick: OP ? L(OP.nick) : "" });
      /* against a friend the bull-up decides who throws first, so the caller waits for it */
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
      board(); cancelAnimationFrame(raf); loop();
      $("#gl").onclick = () => { ban.hidden = true; ban.className = "banner"; if(!OP) bullUp(); else if(coach) warmUp(); else beginVisit(); };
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
    const live = !mode && readLive();
    if(mode) start(); else if(live) offer(live); else if(how === "quick") quick(); else setup();
    return () => { alive = false; stopAll(); stopChase(); caller("stop"); arena("unmount"); };
  };
  D.match.quick = quickCard;
  D.match.startsFor = startsFor;
  D.match.live = readLive;
  D.match.clearLive = clearLive;
})(window.DART);

/* WITH FRIENDS (round 5): games for a group round one phone, on the oche's own throw (oche.js, untouched).
     #multi   Match for 3–4: one leg of 301 or 501 for three or four players (one seat can be a computer character),
              in an order the phone draws; the phone is passed before every visit, a question sets each hand
     #killer  Killer: three to six players, a number each from 1 to 20 (drawn), three lives; hit your own double to
              become a killer, then take the others' lives on their doubles; a killer's own double costs a life
     (the pub quiz is pub.js; Checkout's race is co-game.js)
   Only the phone's owner goes to BALL (one log, vs: true), every player on the phone gets their own XP and trophies.
   What the setups remember (who played, the length, the tiers, Killer's computer seats) is in dart.friendsPref, on this
   phone only. Round 7: a game in play is kept through a reload (dart.friendslive.v1 below, also this phone only), and Killer
   has computer seats. */
(function(D){
  const T = D.T, L = a => T(a[0], a[1]), esc = s => D.esc(s);
  const call = (o, fn, a) => { try { const x = D[o]; if(x && typeof x[fn] === "function") return x[fn](...a); } catch(e){ console.warn(o, fn, e); } };

  /* ---------- shared: the setups' memory, seat colours, who plays ---------- */
  const PKEY = "dart.friendsPref";
  function readPref(){
    let p = {};
    try { p = JSON.parse(localStorage.getItem(PKEY) || "{}") || {}; } catch(e){}
    const o = (x, d) => Object.assign({}, d, x && typeof x === "object" ? x : {});
    p.m = o(p.m, { sel: [], cpu: "", start: 301, tier: "pick", clock: 15 });
    p.k = o(p.k, { sel: [], cpu: [], tier: "pick", clock: 15 });
    p.pub = o(p.pub, { names: [], rounds: 3, per: 2, tier: "mix" });
    if(!p.last || typeof p.last !== "object") p.last = {};
    [p.m, p.k].forEach(g => { if(!Array.isArray(g.sel)) g.sel = []; if(![15, 8].includes(g.clock)) g.clock = 15; if(!["pick", "easy", "medium", "hard"].includes(g.tier)) g.tier = "pick"; });
    if(![301, 501].includes(p.m.start)) p.m.start = 301;
    if(!CPU.includes(p.m.cpu)) p.m.cpu = "";
    /* Killer's computer seats (round 7): none, one or more of the three, each once */
    p.k.cpu = Array.isArray(p.k.cpu) ? [...new Set(p.k.cpu.filter(id => CPU.includes(id)))] : [];
    if(!Array.isArray(p.pub.names)) p.pub.names = [];
    if(![3, 5].includes(p.pub.rounds)) p.pub.rounds = 3;
    if(![1, 2, 3].includes(p.pub.per)) p.pub.per = 2;
    if(!["mix", "easy", "medium", "hard"].includes(p.pub.tier)) p.pub.tier = "mix";
    return p;
  }
  const savePref = p => { try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch(e){} };
  /* a colour a seat: the house's three, then gold, violet and orange */
  const SEAT = ["var(--p0)", "var(--p2)", "var(--p1)", "#e9b949", "#a678f0", "#ff8a3a"];
  /* the computer seats a Match for 3–4 offers: one from the pub, one from the county, one from the open */
  const CPU = ["landlord", "molenaar", "maddog"];
  const shuffle = a => { a = a.slice(); for(let i = a.length - 1; i > 0; i--){ const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const nth = n => D.store.lang === "nl" ? n + "e" : n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");
  /* "Bo", "Bo and Sam", "Bo, Sam and Noor" */
  const and = names => names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + T(" and ", " en ") + names[names.length - 1];

  /* who plays: the players on this phone as chips (the phone's owner always), a name field to add one. sel: their
     indexes in the order they were picked. changed() after every change */
  function who(box, sel, max, changed){
    const P = D.store.players, me = D.store.me;
    for(let i = sel.length - 1; i >= 0; i--) if(!P[sel[i]] || sel.indexOf(sel[i]) !== i) sel.splice(i, 1);
    if(!sel.includes(me)) sel.unshift(me);
    while(sel.length > max) sel.pop();
    box.innerHTML = '<div class="fr-who">' + P.map((p, i) => '<button type="button" data-v="' + i + '" class="' + (sel.includes(i) ? "on" : "") + (i === me ? " me" : "") + '" aria-pressed="' + sel.includes(i) + '">' + D.av(i) + "<span>" + esc(p || T("Player", "Speler")) + "</span></button>").join("") + "</div>" +
      (P.length < D.store.MAX ? '<div class="fr-add"></div>' : "");
    box.querySelectorAll(".fr-who button").forEach(b => b.onclick = () => {
      const i = +b.dataset.v, k = sel.indexOf(i);
      if(i === me) return;
      if(k >= 0) sel.splice(k, 1); else if(sel.length < max) sel.push(i); else return D.fx.buzz([20, 30, 20]);
      D.sfx.tick(); changed();
    });
    const add = box.querySelector(".fr-add");
    if(add) D.addForm(add, T("Add a player", "Speler toevoegen"), i => { if(!sel.includes(i) && sel.length < max) sel.push(i); changed(); });
  }
  const chip = (v, txt) => '<button type="button" data-v="' + v + '">' + txt + "</button>";
  const line = (label, id, chips, cls) => '<div class="ms-row' + (cls ? " " + cls : "") + '"><span>' + label + '</span><div class="chips" id="' + id + '">' + chips + "</div></div>";
  const tierChips = (all) => (all ? chip("pick", T("Pick", "Kies")) : chip("mix", "Mix")) + D.hand.TIERS.map(t => chip(t, L(D.oche.TIER[t].n))).join("");
  /* one setup choice: its chips lit, a tap sets it */
  function pickRow(el, id, get, set, after){
    const mark = () => el.querySelectorAll("#" + id + " button").forEach(b => b.classList.toggle("on", b.dataset.v === String(get())));
    el.querySelectorAll("#" + id + " button").forEach(b => b.onclick = () => { set(b.dataset.v); D.sfx.tick(); mark(); if(after) after(); });
    mark();
  }
  /* a game page's top, and the walk-on's order list */
  const top = (title, slot) => '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>" + title + "</b><span></span></div>" + D.band(slot);
  /* the 501 Match's look while the board is up (match.css), the page's own around it */
  const look = (el, on) => { el.classList.toggle("s-match", on); document.body.classList.toggle("in-match", on); };
  /* the XP of every person on the phone as one card (progress.render) */
  const merge = rs => { rs = rs.filter(Boolean); return rs.length ? { id: rs[0].id, players: [].concat(...rs.map(r => r.players)) } : null; };

  /* ---------- A GAME IN PLAY SURVIVES A RELOAD (round 7) ----------
     dart.friendslive.v1, on this phone only (who sits round this phone is this phone's business): { v: 1, g: { game: slot } },
     a slot a game, so a Killer left half-way and a pub quiz can both wait. The games: multi, killer, pub, each (One name
     each), nleng, timeline (a run) and tlday (the Timeline's today's ten). A slot is the game as it stands, kept at every step, plus t (when), who
     ([{ i, n }]: the people by index and name on this phone; renamed or gone and the slot no longer fits), own (a one-player
     game's player) and line ([en, nl], Home's card). It goes after a day, as dart.live.v1 does. Leave clears it, and so does
     the game's end, before its one log to BALL: a game carried on is logged once. */
  const LKEY = "dart.friendslive.v1", LMS = 864e5;
  const LIVE_GAMES = {
    multi: { href: "#multi", n: () => M_NAME() }, killer: { href: "#killer", n: () => "Killer" }, pub: { href: "#pub", n: () => T("Pub quiz", "Kroegquiz") },
    each: { href: "#lists-each", n: () => T("One name each", "Om de beurt een naam") }, nleng: { href: "#nleng", n: () => T("Netherlands v England", "Nederland – Engeland") },
    timeline: { href: "#timeline", n: () => T("Timeline", "Tijdlijn") }, tlday: { href: "#timeline-day", n: () => T("Timeline · today’s ten", "Tijdlijn · de tien van vandaag") }
  };
  function liveRead(){
    let s = null; try { s = JSON.parse(localStorage.getItem(LKEY) || "null"); } catch(e){}
    return s && s.v === 1 && s.g && typeof s.g === "object" ? s : { v: 1, g: {} };
  }
  function liveWrite(s){ try { if(Object.keys(s.g).length) localStorage.setItem(LKEY, JSON.stringify(s)); else localStorage.removeItem(LKEY); } catch(e){} }
  /* stale: a day old, a game we don't know, or the people on it aren't on this phone under those names any more */
  const stale = (g, x) => { const P = D.store.players; return !LIVE_GAMES[g] || !x || typeof x !== "object" || !(Date.now() - (+x.t || 0) < LMS) || (Array.isArray(x.who) && x.who.some(w => w && w.i >= 0 && P[w.i] !== w.n)); };
  function liveGet(g){
    const s = liveRead(), x = s.g[g];
    if(!x) return null;
    if(stale(g, x)){ delete s.g[g]; liveWrite(s); return null; }
    /* a one-player game (a Timeline run) waits for its own player */
    return x.own == null || x.own === D.store.me ? x : null;
  }
  function liveSet(g, x){ const s = liveRead(); s.g[g] = Object.assign({}, x, { t: Date.now() }); liveWrite(s); }
  function liveClear(g){ const s = liveRead(); if(s.g[g]){ delete s.g[g]; liveWrite(s); } }
  /* every game waiting for whoever is playing, newest first (Home's Today) */
  const liveList = () => Object.keys(liveRead().g).map(g => [g, liveGet(g)]).filter(x => x[1]).sort((a, b) => b[1].t - a[1].t);
  /* the people of a game, for the slot (a computer seat is null) */
  const whoOf = idxs => idxs.map(i => typeof i === "number" && i >= 0 ? { i, n: D.store.players[i] } : null);
  /* the screen a game left half-way opens on, as the 501 Match's: where it stood, then Carry on or a new one.
     o: { top, board (html), lead (html), note, load (a promise first), carry, fresh, freshTxt } */
  function offerGame(el, o){
    el.innerHTML = o.top + '<div class="g-body ms d-live fr-live"><p class="lbl">' + T("Your game is waiting", "Je spel wacht op je") + "</p>" + (o.board || "") +
      '<p class="lead">' + o.lead + "</p>" + (o.note ? '<p class="note fr-note">' + o.note + "</p>" : "") +
      '<div class="ms-go"><button class="go" id="carry">' + T("Carry on", "Verder spelen") + '</button><button class="go ghost" id="fresh">' + (o.freshTxt || T("New game", "Nieuw spel")) + '</button><p class="count" id="ld"></p></div></div>';
    const go = el.querySelector("#carry"), ld = el.querySelector("#ld");
    go.onclick = () => {
      go.disabled = true; ld.textContent = T("Loading questions…", "Vragen laden…");
      Promise.resolve(o.load ? o.load() : null).then(() => o.carry()).catch(e => { console.warn(e); go.disabled = false; ld.textContent = T("It won’t load. Try again in a moment.", "Het laadt niet. Probeer het zo nog eens."); });
    };
    el.querySelector("#fresh").onclick = () => { D.sfx.tick(); o.fresh(); };
    D.fx.stagger(el.querySelector(".g-body"), ".lbl, .dl-sb, .lead, .ms-go", 0);
  }
  /* the offer's little board: a row a player, a big number and a line */
  const liveBoard = rows => '<div class="dl-sb fr-sb">' + rows.map(r => '<div style="--pc:' + r.pc + '"><b>' + esc(r.n) + '</b><span class="chalk">' + r.big + "</span><em>" + r.s + "</em></div>").join("") + "</div>";
  /* a question left open by the reload counts as too late (the daily's rule): this note says so */
  const tooLate = () => T("A question that was open counts as too late.", "Een vraag die openstond, telt als te laat.");

  /* the share button of an end screen (round 6): the picture drawn as the screen opens (card.js), the line from the same rows */
  function shareBtn(el, make, game){
    const btn = el.querySelector("#share"); if(!btn || !D.card) return;
    const o = make(), line = ["DART · " + o.head, o.verdict].concat(o.rows.map(r => r.pos + ". " + r.name + " " + r.val)).join(String.fromCharCode(10));
    const pic = D.card.ready(() => D.card.friends(o));
    btn.onclick = () => { D.ball.event("share", { game }); D.card.share(pic, line, btn, o.head, "dart-" + game + ".png"); };
  }
  /* the end screen's table: a row a player, best first */
  function table(rows, cols){
    return '<div class="fr-table" style="--cols:' + cols.length + '"><div class="fr-tr fr-th"><span></span><span></span>' + cols.map(c => "<span>" + c[0] + "</span>").join("") + "</div>" +
      rows.map((r, k) => '<div class="fr-tr' + (k === 0 ? " w" : "") + (r.me ? " me" : "") + '" style="--pc:' + r.pc + '"><b class="fr-pos">' + r.pos + '</b><span class="fr-nm">' + esc(r.name) + "</span>" + cols.map(c => "<span>" + c[1](r) + "</span>").join("") + "</div>").join("") + "</div>";
  }

  /* ================================================================== Match for 3–4 */
  const M_NAME = () => T("Match for 3–4", "Match voor 3–4");
  const rulesMulti = () => T(
    "<p>Three or four players on one phone, one leg of 301 or 501: down to zero, the last dart on a double (the bull counts as one). Too much, a 1 left or no double at the end is a bust: the visit scores nothing.</p>" +
    "<p>The phone draws the throwing order. Before every visit it names who’s up: pass it on.</p>" +
    "<p><b>Every visit starts with a question</b>, as in the 501 Match: the answer sets your hand for all three darts. Right is a steady hand, wrong shakes it. Touch the board, hold, and <b>let go when the ring turns gold</b>.</p>" +
    "<p>The first to check out wins; the others are ranked by what they still needed. A computer character can take a seat, throwing at its own average.</p>",
    "<p>Drie of vier spelers op één telefoon, één leg van 301 of 501: naar nul, de laatste pijl op een dubbel (de bull telt als dubbel). Te veel, 1 over of niet op een dubbel geëindigd is bust: de beurt telt niet.</p>" +
    "<p>De telefoon loot de volgorde. Voor elke beurt zegt hij wie er moet gooien: geef hem door.</p>" +
    "<p><b>Elke beurt begint met een vraag</b>, net als in de 501 Match: het antwoord bepaalt je hand voor alle drie de pijlen. Goed is een vaste hand, fout laat hem trillen. Raak het bord, houd vast en <b>laat los als de ring goud wordt</b>.</p>" +
    "<p>Wie het eerst uitgooit, wint; de rest staat op volgorde van wat ze nog nodig hadden. Een computertype kan meedoen, op zijn eigen gemiddelde.</p>");
  /* XP for a Match for 3–4 (DART's and BALL's): 40 to play, 10 a right answer, a win 60 and 30 for every player past two */
  const xpMulti = (p, won, n) => Math.min(400, 40 + 10 * p.qRight + (won ? 60 + 30 * (n - 2) : 0));

  D.multi = function(el){
    let alive = true, E = null;
    const pref = readPref(), m = pref.m;
    function setup(){
      look(el, false); if(E){ E.stop(); E = null; }
      const H = D.hand;
      el.innerHTML = top(M_NAME(), "multi-head") +
        '<div class="g-body ms fr"><p class="lead">' + T("Three or four of you round one phone. One leg, a question before every visit.", "Met drie of vier man rond één telefoon. Eén leg, een vraag voor elke beurt.") + "</p>" +
        '<div class="ms-row wide"><span>' + T("Players", "Spelers") + '</span><div id="who"></div></div>' +
        line(T("Computer", "Computer"), "cpu", chip("", T("None", "Geen")) + CPU.map(id => chip(id, esc(L(H.opp(id).nick)))).join(""), "wide") +
        line("Start", "start", chip(301, "301") + chip(501, "501")) +
        line(T("Questions", "Vragen"), "tier", tierChips(true), "wide") +
        line(T("Clock", "Klok"), "clock", chip(15, "15 s") + chip(8, "8 s")) +
        D.rules(rulesMulti()) +
        '<div class="ms-go"><button class="go" id="go">Game on</button><p class="count" id="ld"></p></div></div>';
      const go = el.querySelector("#go"), ld = el.querySelector("#ld");
      const count = () => m.sel.length + (m.cpu ? 1 : 0);
      const check = () => {
        const n = count(), ok = n >= 3 && n <= 4;
        go.disabled = !ok;
        ld.textContent = ok ? T(n + " players, the order is drawn", n + " spelers, de volgorde wordt geloot") : n < 3 ? T("Three or four players: pick or add " + (3 - n) + " more (the computer counts).", "Drie of vier spelers: kies of voeg er nog " + (3 - n) + " toe (de computer telt mee).") : T("Four at most.", "Hooguit vier.");
      };
      const people = () => who(el.querySelector("#who"), m.sel, m.cpu ? 3 : 4, () => { people(); check(); });
      people();
      pickRow(el, "cpu", () => m.cpu, v => { m.cpu = v; }, () => { people(); check(); });
      pickRow(el, "start", () => m.start, v => { m.start = +v; });
      pickRow(el, "tier", () => m.tier, v => { m.tier = v; });
      pickRow(el, "clock", () => m.clock, v => { m.clock = +v; });
      check();
      D.fx.stagger(el.querySelector(".g-body"), null, 0);
      go.onclick = () => {
        savePref(pref);
        go.disabled = true; ld.textContent = T("Loading questions…", "Vragen laden…");
        D.qs.load().then(() => alive && play(shuffle(m.sel.concat(m.cpu ? ["cpu"] : [])), cfg())).catch(() => { go.disabled = false; ld.textContent = T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens."); });
      };
    }

    /* the game's own settings, kept with it (the setup may change while it waits) */
    const cfg = () => ({ start: m.start, tier: m.tier, clock: m.clock, cpu: m.cpu });
    const avgOf = p => p.darts ? p.scored / p.darts * 3 : 0;
    const nickOf = (p, c) => L(D.hand.opp(p.oid || c.cpu).nick);
    /* snap: a kept game carried on (dart.friendslive.v1), the players as they were */
    function play(seats, c, snap){
      look(el, true);
      const P = D.store.players, H = D.hand, N = seats.length, id = snap ? snap.id : "multi-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      const pl = seats.map(s => s === "cpu" ? D.oche.player(H.opp(c.cpu).name, -1, true, c.start, null, c.cpu) : D.oche.player(P[s] || T("Player", "Speler"), s, false, c.start, pref.last[s]));
      if(snap) snap.pl.forEach((x, i) => { if(pl[i]) Object.assign(pl[i], x); });
      const nm = p => p.cpu ? nickOf(p, c) : p.name;
      /* kept at every step; fin: the leg is won (by that seat), only the result is left to show */
      const keep = (s, fin) => { const p = s.pl[s.turn] || s.pl[0], n = k => p.cpu ? H.opp(p.oid || c.cpu).nick[k] : p.name;
        liveSet("multi", { id, seats, c, who: whoOf(seats), pl: s.pl, turn: s.turn, leg: s.leg || 1, starter: s.starter || 0, q: s.q || null, fin: fin == null ? null : fin,
          line: fin != null ? ["The leg is won: see the result", "De leg is uit: bekijk de uitslag"] : [n(0) + " to throw · needs " + p.left, n(1) + " gooit · nog " + p.left] }); };
      if(!snap) D.ball.event("game_start", { game: "multi", players: N, cpu: !!c.cpu, start: c.start, level: c.tier });
      E = D.oche(el, {
        pl, clock: c.clock, legs: 1, snap: snap ? { leg: snap.leg || 1, set: 1, starter: snap.starter || 0, turn: snap.turn || 0, q: snap.q || null } : null,
        head: () => c.start + " · " + T(N + " players", N + " spelers"),
        pc: (p, i) => SEAT[i],
        tier: () => c.tier,
        picked: (p, t) => { pref.last[p.idx] = t; savePref(pref); },
        /* the phone goes round: every visit says whose it is */
        pass: () => true,
        keep: s => keep(s),
        /* the leg is won: kept as over, so a reload in the moment before the result still shows it (and logs it once) */
        clear: () => keep({ pl: pl.map(E.plain), turn: E.turn, leg: E.leg, starter: E.starter }, E.turn),
        sure: () => T("Sure? The leg ends", "Zeker? De leg stopt"),
        stop: () => { liveClear("multi"); D.go("#spelen"); },
        end: w => result(w, pl, seats, id, c)
      });
      if(snap) return E.begin();
      const $ = E.$, ban = $("#ban");
      ban.hidden = false; ban.className = "banner walk fr-walk";
      ban.innerHTML = '<p class="lbl">' + c.start + " · " + T("one leg · the order, drawn", "één leg · de volgorde, geloot") + "</p>" +
        '<ol class="fr-order">' + pl.map((p, i) => '<li style="--pc:' + SEAT[i] + '"><b>' + (i + 1) + "</b><span>" + esc(nm(p)) + "</span>" + (p.cpu ? "<small>" + T("avg ~", "gem ~") + E.opOf(p).avg + "</small>" : "") + "</li>").join("") + "</ol>" +
        '<button class="go" id="gl">Game on</button>';
      D.fx.stagger(ban, ".fr-order li", 1);
      $("#gl").onclick = () => { ban.hidden = true; ban.className = "banner"; E.begin(); };
    }

    function result(w, pl, seats, id, c){
      /* over: nothing left to carry on, before the one log to BALL */
      liveClear("multi");
      look(el, false);
      const N = pl.length, me = D.store.me, rank = [w].concat(pl.filter(p => p !== w).sort((a, b) => a.left - b.left || b.scored - a.scored));
      const pos = p => rank.indexOf(p) + 1, nm = p => p.cpu ? nickOf(p, c) : p.name;
      /* each person on the phone: their XP and trophies */
      const prog = merge(rank.filter(p => !p.cpu).map(p => D.progress.award(p.idx, "multi", xpMulti(p, p === w, N), { won: p === w, n: N, right: p.qRight, place: pos(p) })));
      /* BALL hears the phone's owner only, once */
      const mine = pl.find(p => !p.cpu && p.idx === me);
      if(mine){
        const won = mine === w, others = pl.filter(p => p !== mine).map(nm);
        D.ball.log("multi", { score: won ? 1 : 0, max: 1, won, vs: true, mode: N + "p", level: c.tier, xp: xpMulti(mine, won, N), id, detail: { vs: and(others) },
          label: (won ? T("Won · ", "Gewonnen · ") : T(nth(pos(mine)) + " of " + N + " · ", nth(pos(mine)) + " van " + N + " · ")) + N + T(" players · ", " spelers · ") + c.start });
        D.ball.event("game_finish", { game: "multi", won, place: pos(mine), players: N, cpu: !!c.cpu, start: c.start, avg: Math.round(avgOf(mine) * 10) / 10, right: mine.qRight, asked: mine.qAll });
      }
      const rows = rank.map(p => ({ pos: pos(p), name: nm(p), pc: SEAT[pl.indexOf(p)], me: !p.cpu && p.idx === me, p }));
      el.innerHTML = top(T("Result", "Uitslag"), "multi-head") +
        '<div class="g-body end fr-end"><p class="lbl">' + M_NAME() + " · " + c.start + " · " + T(N + " players", N + " spelers") + '</p>' +
        '<p class="verdict">' + esc(nm(w)) + T(" wins the leg!", " wint de leg!") + "</p>" +
        table(rows, [[T("Left", "Over"), r => r.p.left || "0"], [T("Avg", "Gem"), r => r.p.darts ? avgOf(r.p).toFixed(1) : "–"], [T("Darts", "Pijlen"), r => r.p.darts], ["180s", r => r.p.n180], [T("Right", "Goed"), r => r.p.cpu ? "–" : r.p.qRight + "/" + r.p.qAll]]) +
        '<div class="prog-slot"></div><button class="go" id="share">' + T("Share", "Delen") + "</button>" +
        '<div class="row"><button class="go" id="again">' + T("Again, new order", "Nog een, nieuwe volgorde") + '</button><a class="go ghost" href="#spelen">Menu</a></div></div>';
      D.fx.stagger(el.querySelector(".g-body"), ".verdict, .fr-tr, .row", 1);
      /* confetti only when the phone's owner wins (round 6: not on a loss) */
      const meWon = !!mine && mine === w;
      if(prog) call("progress", "render", [el.querySelector(".prog-slot"), prog, 900, { party: meWon }]);
      if(meWon){ D.sfx.good(); setTimeout(() => alive && D.fx.party(), 700); }
      shareBtn(el, () => ({ head: M_NAME() + " · " + c.start, verdict: nm(w) + T(" wins the leg!", " wint de leg!"), sub: T(N + " players · average", N + " spelers · gemiddelde"),
        rows: rows.map(r => ({ pos: r.pos, name: r.name, me: r.me, val: r.p.darts ? avgOf(r.p).toFixed(1) : "–" })) }), "multi");
      el.querySelector("#again").onclick = () => { D.qs.load().then(() => alive && play(shuffle(seats), c)); };
    }

    /* a leg left behind by a reload: where it stood, then carry on (darts thrown after the answer are thrown again, as in
       the 501 Match) or a new one */
    function offer(s){
      const c = s.c, rest = s.pl.map((x, i) => Object.assign({ i }, x)), up = s.pl[s.turn] || s.pl[0];
      const nm = x => x.cpu ? nickOf(x, c) : x.name;
      offerGame(el, { top: top(M_NAME(), "multi-head"),
        board: liveBoard(rest.map(x => ({ n: nm(x), pc: SEAT[x.i], big: x.left, s: T("to go · avg ", "te gaan · gem ") + (x.darts ? avgOf(x).toFixed(1) : "–") }))),
        lead: s.fin != null ? T("The leg is won. The result is waiting.", "De leg is uit. De uitslag wacht.") : c.start + " · " + T(s.pl.length + " players", s.pl.length + " spelers") + " · " + esc(nm(up)) + T(" to throw", " gooit"),
        load: () => D.qs.load(),
        carry: () => {
          if(!alive) return;
          D.ball.event("game_resume", { game: "multi", players: s.pl.length });
          if(s.fin != null){
            const P = D.store.players, H = D.hand;
            const pl = s.seats.map((x, i) => Object.assign(x === "cpu" ? D.oche.player(H.opp(c.cpu).name, -1, true, c.start, null, c.cpu) : D.oche.player(P[x], x, false, c.start), s.pl[i]));
            return result(pl[s.fin], pl, s.seats, s.id, c);
          }
          play(s.seats, c, s);
        },
        fresh: () => { liveClear("multi"); setup(); } });
    }

    const kept = liveGet("multi");
    if(kept) offer(kept); else setup();
    return () => { alive = false; if(E) E.stop(); call("caller", "stop", []); call("arena", "unmount", []); look(el, false); };
  };

  /* ================================================================== Killer */
  const BIG = 1000, LIVES = 3;
  const rulesKiller = () => T(
    "<p>Three to six players on one phone. The phone draws each of you a number from 1 to 20, and that double is yours (D7 for a 7). Everyone starts with <b>three lives</b>.</p>" +
    "<p><b>Become a killer.</b> Hit your own double once and you’re a killer. Until then only your own double counts.</p>" +
    "<p><b>Take lives.</b> As a killer, every dart in someone else’s double takes one of their lives. Only the double: the single and the treble of their number do nothing.</p>" +
    "<p><b>Careful.</b> A killer who hits their own double loses a life, as in the pub.</p>" +
    "<p>Lose your last life and you’re out. The last one standing wins. Once it’s decided, the visit ends there: the darts left in your hand aren’t thrown.</p>" +
    "<p><b>Every visit starts with a question</b>, as in the 501 Match: the answer sets your hand for all three darts. Right is a steady hand; wrong pulls your darts off the double. Let go when the ring turns gold.</p>" +
    "<p><b>Computer seats.</b> One or more characters can take a seat, each throwing at its own level: its own double first, then the double of whoever has the fewest lives.</p>",
    "<p>Drie tot zes spelers op één telefoon. De telefoon loot voor iedereen een getal van 1 tot 20, en die dubbel is van jou (D7 bij een 7). Iedereen begint met <b>drie levens</b>.</p>" +
    "<p><b>Word killer.</b> Raak één keer je eigen dubbel en je bent killer. Tot dan telt alleen je eigen dubbel.</p>" +
    "<p><b>Pak levens.</b> Als killer kost elke pijl in de dubbel van een ander die speler een leven. Alleen de dubbel: de single en de triple van hun getal doen niets.</p>" +
    "<p><b>Pas op.</b> Raak je als killer je eigen dubbel, dan kost dat jou een leven, zoals in de kroeg.</p>" +
    "<p>Je laatste leven kwijt en je ligt eruit. Wie als laatste overblijft, wint. Is het beslist, dan stopt de beurt meteen: de pijlen die je nog in je hand hebt, gooi je niet meer.</p>" +
    "<p><b>Elke beurt begint met een vraag</b>, net als in de 501 Match: het antwoord bepaalt je hand voor alle drie de pijlen. Goed is een vaste hand; fout trekt je pijlen van de dubbel af. Laat los als de ring goud wordt.</p>" +
    "<p><b>Computerspelers.</b> Eén of meer types kunnen meedoen, elk op zijn eigen niveau: eerst op de eigen dubbel, dan op de dubbel van wie de minste levens heeft.</p>");
  /* XP for Killer (DART's and BALL's): 40 to play, 10 a right answer, 20 a life taken, a win 100 */
  const xpKiller = (p, k, won) => Math.min(400, 40 + 10 * p.qRight + 20 * k.taken + (won ? 100 : 0));
  /* THE RULES, on their own (tested in _tests/friends-test.js): seat i's darts of a visit on the state K (one { num,
     lives, killer, out, taken } a seat). Only doubles count. Your own: a killer if you weren't, else a life gone. Someone
     else's, as a killer: a life of theirs. Stops once one seat is left. Returns what happened, in order */
  function killerVisit(K, i, darts){
    const ev = [], left = () => K.filter(k => !k.out).length;
    for(const d of darts || []){
      if(left() <= 1 || K[i].out) break;
      if(!d || d.bo || d.robin || d.m !== 2) continue;
      const j = K.findIndex(k => k.num === d.n);
      if(j < 0 || K[j].out) continue;
      if(j === i){
        if(!K[i].killer){ K[i].killer = true; ev.push({ t: "killer", i }); }
        else { K[i].lives--; ev.push({ t: "self", i }); if(K[i].lives <= 0){ K[i].out = true; ev.push({ t: "out", i: i }); } }
      } else if(K[i].killer){
        K[j].lives--; K[i].taken++; ev.push({ t: "hit", i: j });
        if(K[j].lives <= 0){ K[j].out = true; ev.push({ t: "out", i: j }); }
      }
    }
    return ev;
  }
  /* the next seat still in, round the table */
  const killerNext = (K, i) => { for(let k = 1; k <= K.length; k++){ const j = (i + k) % K.length; if(!K[j].out) return j; } return i; };
  /* the numbers, one a player, all different */
  const killerDraw = n => shuffle(Array.from({ length: 20 }, (_, i) => i + 1)).slice(0, n);
  /* round 7: after these darts of seat i, is the visit over? The game is decided (one left), or the thrower is out: the
     darts after that would count for nothing, so they aren't thrown */
  const killerOver = (K, i, darts) => { const S = K.map(x => Object.assign({}, x)); killerVisit(S, i, darts); return S.filter(x => !x.out).length <= 1 || S[i].out; };
  /* round 7, A COMPUTER SEAT: where it aims, by Killer's logic (hand.js throws the dart, as it does in every match). Not a
     killer yet: its own double. A killer: the double of whoever else is in with the fewest lives (the first round the
     table on a tie), never its own */
  function killerAim(K, i){
    if(!K[i].killer) return { m: 2, n: K[i].num };
    const t = K.map((x, j) => j).filter(j => j !== i && !K[j].out).sort((a, b) => K[a].lives - K[b].lives || (a - i + K.length) % K.length - (b - i + K.length) % K.length)[0];
    return t == null ? { m: 3, n: 20 } : { m: 2, n: K[t].num };
  }
  /* a seat: a player's index on this phone, or "cpu:<character>" */
  const cpuSeat = s => typeof s === "string" && s.startsWith("cpu:") ? s.slice(4) : null;

  D.killer = function(el){
    let alive = true, E = null;
    const pref = readPref(), k = pref.k;
    function setup(){
      look(el, false); if(E){ E.stop(); E = null; }
      const H = D.hand;
      el.innerHTML = top("Killer", "killer-head") +
        '<div class="g-body ms fr"><p class="lead">' + T("A number each, three lives each. Hit your double, then go after theirs.", "Ieder een getal, ieder drie levens. Raak je eigen dubbel, en dan die van de rest.") + "</p>" +
        '<div class="ms-row wide"><span>' + T("Players", "Spelers") + '</span><div id="who"></div></div>' +
        line(T("Computer seats", "Computerspelers"), "kcpu", CPU.map(id => chip(id, esc(L(H.opp(id).nick)))).join(""), "wide") +
        line(T("Questions", "Vragen"), "tier", tierChips(true), "wide") +
        line(T("Clock", "Klok"), "clock", chip(15, "15 s") + chip(8, "8 s")) +
        D.rules(rulesKiller()) +
        '<div class="ms-go"><button class="go" id="go">Game on</button><p class="count" id="ld"></p></div></div>';
      const go = el.querySelector("#go"), ld = el.querySelector("#ld");
      const check = () => {
        const n = k.sel.length + k.cpu.length, ok = n >= 3 && n <= 6;
        go.disabled = !ok;
        ld.textContent = ok ? T(n + " players, the numbers are drawn", n + " spelers, de getallen worden geloot") : n < 3 ? T("Three to six players: pick or add " + (3 - n) + " more (a computer counts).", "Drie tot zes spelers: kies of voeg er nog " + (3 - n) + " toe (een computer telt mee).") : T("Six at most.", "Hooguit zes.");
      };
      const people = () => who(el.querySelector("#who"), k.sel, 6 - k.cpu.length, () => { people(); check(); });
      people();
      /* the computer seats: none, one or more of the three characters, each a toggle */
      const cpuMark = () => el.querySelectorAll("#kcpu button").forEach(b => { const on = k.cpu.includes(b.dataset.v); b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
      el.querySelectorAll("#kcpu button").forEach(b => b.onclick = () => {
        const v = b.dataset.v, j = k.cpu.indexOf(v);
        if(j >= 0) k.cpu.splice(j, 1); else if(k.sel.length + k.cpu.length < 6) k.cpu.push(v); else return D.fx.buzz([20, 30, 20]);
        D.sfx.tick(); cpuMark(); people(); check();
      });
      cpuMark();
      pickRow(el, "tier", () => k.tier, v => { k.tier = v; });
      pickRow(el, "clock", () => k.clock, v => { k.clock = +v; });
      check();
      D.fx.stagger(el.querySelector(".g-body"), null, 0);
      go.onclick = () => {
        savePref(pref);
        go.disabled = true; ld.textContent = T("Loading questions…", "Vragen laden…");
        const c = { tier: k.tier, clock: k.clock };
        D.qs.load().then(() => alive && play(shuffle(k.sel.concat(k.cpu.map(id => "cpu:" + id))), c)).catch(() => { go.disabled = false; ld.textContent = T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens."); });
      };
    }

    /* the players at the oche for these seats (a computer by its nickname) */
    const seatPl = seats => { const P = D.store.players, H = D.hand;
      return seats.map(s => { const o = cpuSeat(s); return o ? D.oche.player(L(H.opp(o).nick), -1, true, BIG, null, o) : D.oche.player(P[s] || T("Player", "Speler"), s, false, BIG, pref.last[s]); }); };
    /* snap: a kept game carried on (dart.friendslive.v1): the players, the lives and the numbers as they were */
    function play(seats, c, snap){
      look(el, true);
      const N = seats.length, id = snap ? snap.id : "killer-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), nums = snap ? snap.nums : killerDraw(N);
      const pl = seatPl(seats);
      if(snap) snap.pl.forEach((x, i) => { if(pl[i]) Object.assign(pl[i], x); });
      const K = snap ? snap.K : pl.map((p, i) => ({ num: nums[i], lives: LIVES, killer: false, out: false, taken: 0, best: 0, outAt: 0 }));
      let outs = snap ? snap.outs || 0 : 0, last = null;
      const ix = p => pl.indexOf(p), dbl = i => ({ m: 2, n: K[i].num });
      /* the state with this visit's darts so far (the aim chips change the moment you're a killer) */
      const now = p => { const S = K.map(x => Object.assign({}, x)); killerVisit(S, ix(p), E ? E.visit : []); return S; };
      /* the score bug while darts are in the board: the thrower's darts so far counted (a killer the moment it lands) */
      const cur = () => E && (E.phase === "throw" || E.phase === "flying" || E.phase === "cpu") ? now(pl[E.turn]) : K;
      const lives = n => '<i class="k-lives" aria-label="' + n + T(" lives", " levens") + '">' + [0, 1, 2].map(j => "<b" + (j < n ? "" : ' class="gone"') + "></b>").join("") + "</i>";
      /* kept at every step; fin: decided, only the result is left to show */
      const keep = (s, fin) => { const p = s.pl[s.turn] || s.pl[0], n = K.filter(x => !x.out).length;
        liveSet("killer", { id, seats, c, nums, K, outs, who: whoOf(seats), pl: s.pl, turn: s.turn, starter: s.starter || 0, q: s.q || null, fin: !!fin,
          line: fin ? ["It’s decided: see the result", "Het is beslist: bekijk de uitslag"] : [n + " left · " + p.name + " to throw", n + " over · " + p.name + " gooit"] }); };
      if(!snap) D.ball.event("game_start", { game: "killer", players: N, cpu: seats.filter(cpuSeat).length, level: c.tier });
      E = D.oche(el, {
        pl, clock: c.clock, legs: 1, snap: snap ? { leg: 1, set: 1, starter: snap.starter || 0, turn: snap.turn || 0, q: snap.q || null } : null,
        head: () => "Killer · " + T(K.filter(x => !x.out).length + " left", K.filter(x => !x.out).length + " over"),
        pc: (p, i) => SEAT[i],
        lg: () => "",
        left: p => cur()[ix(p)].lives,
        sbx: p => { const x = cur()[ix(p)]; return "<em>D" + x.num + "</em>" + lives(x.lives) + (x.out ? '<span class="k-st out">' + T("Out", "Eruit") + "</span>" : x.killer ? '<span class="k-st k">Killer</span>' : ""); },
        tier: () => c.tier,
        picked: (p, t) => { pref.last[p.idx] = t; savePref(pref); },
        pass: () => true,
        passLine: p => { const x = K[ix(p)]; return x.killer ? T("Killer: take their lives", "Killer: pak hun levens") : T("Your double: <b>D" + x.num + "</b>. Hit it to become a killer", "Jouw dubbel: <b>D" + x.num + "</b>. Raak hem en je bent killer"); },
        /* not a killer yet: your own double, locked; a killer: the doubles of the others still in, the fewest lives first */
        target: p => { const S = now(p), i = ix(p); return S[i].killer ? null : { d: dbl(i), say: p.cpu ? T("Its double", "Zijn dubbel") : T("Your double", "Jouw dubbel") }; },
        aims: p => {
          const S = now(p), i = ix(p);
          if(!S[i].killer) return [dbl(i)];
          return S.map((x, j) => j).filter(j => j !== i && !S[j].out).sort((a, b) => S[a].lives - S[b].lives || a - b).slice(0, 4).map(dbl);
        },
        /* a computer seat aims by Killer's logic, on the state with its darts so far; its dart is thrown as in every match */
        cpuAim: p => killerAim(now(p), ix(p)),
        /* the deciding dart ends the visit (and a thrower knocked out by their own double) */
        over: (p, darts) => killerOver(K, ix(p), darts),
        visit(p, how, n, darts){
          const i = ix(p), ev = killerVisit(K, i, darts), hits = ev.filter(e => e.t === "hit").length;
          K[i].best = Math.max(K[i].best, hits);
          ev.filter(e => e.t === "out").forEach(e => { K[e.i].outAt = ++outs; });
          p.left = BIG;
          const nm = j => pl[j].name, outsNow = ev.filter(e => e.t === "out"), self = ev.some(e => e.t === "self"), was = ev.find(e => e.t === "killer");
          const still = K.filter(x => !x.out).length > 1;
          if(!still){ const w = K.findIndex(x => !x.out); last = { b: T("Last one standing", "Als laatste over"), s: nm(w) + T(" wins", " wint"), cls: "max" }; }
          else if(outsNow.length) last = { b: and(outsNow.map(e => nm(e.i))) + T(" out", " eruit"), s: self && outsNow.some(e => e.i === i) ? T("Their own double", "Op de eigen dubbel") : T("Taken by ", "Gepakt door ") + p.name, cls: "bust" };
          else if(hits) last = { b: hits > 1 ? T(hits + " lives taken", hits + " levens gepakt") : T("Life taken", "Leven gepakt"), s: T("Lives left: ", "Levens over: ") + [...new Set(ev.filter(e => e.t === "hit").map(e => e.i))].map(j => nm(j) + " " + K[j].lives).join(" · "), cls: "max" };
          else if(was && self) last = { b: "Killer", s: T("…and a life gone on your own double", "…en een leven kwijt op de eigen dubbel"), cls: "bust" };
          else if(was) last = { b: "Killer!", s: p.name + T(" can take lives now", " mag nu levens pakken"), cls: "max" };
          else if(self) last = { b: T("Own double", "Eigen dubbel"), s: T("A life gone: ", "Een leven kwijt: ") + K[i].lives + T(" left", " over"), cls: "bust" };
          else last = { b: T("Nothing", "Niks"), s: K[i].killer ? T("No double hit", "Geen dubbel geraakt") : "D" + K[i].num + T(" still to hit", " nog raken"), cls: "" };
          /* decided: kept as over, so a reload before the result still shows it (and logs it once) */
          if(!still) keep({ pl: pl.map(E.plain), turn: i, starter: E.starter }, true);
          return still;
        },
        pop: () => last,
        next: t => killerNext(K, t),
        keep: s => keep(s),
        sure: () => T("Sure? The game ends", "Zeker? Het spel stopt"),
        stop: () => { liveClear("killer"); D.go("#spelen"); },
        end: () => result(pl, K, seats, id, c)
      });
      if(snap) return E.begin();
      const $ = E.$, ban = $("#ban");
      ban.hidden = false; ban.className = "banner walk fr-walk";
      ban.innerHTML = '<p class="lbl">Killer · ' + T("the numbers, drawn", "de getallen, geloot") + "</p>" +
        '<ol class="fr-order">' + pl.map((p, i) => '<li style="--pc:' + SEAT[i] + '"><b>' + (i + 1) + "</b><span>" + esc(p.name) + "</span><em>D" + K[i].num + "</em></li>").join("") + "</ol>" +
        '<p class="w-tell">' + T("Hit your own double to become a killer, then take the others’ lives. Three each.", "Raak je eigen dubbel en je bent killer, pak dan de levens van de rest. Drie per persoon.") + "</p>" +
        '<button class="go" id="gl">Game on</button>';
      D.fx.stagger(ban, ".fr-order li", 1);
      $("#gl").onclick = () => { ban.hidden = true; ban.className = "banner"; E.begin(); };
    }

    function result(pl, K, seats, id, c){
      /* over: nothing left to carry on, before the one log to BALL */
      liveClear("killer");
      look(el, false);
      const N = pl.length, me = D.store.me, wi = K.findIndex(x => !x.out), key = i => K[i].out ? K[i].outAt : 1e9, order = pl.map((p, i) => i).sort((a, b) => key(b) - key(a));
      const pos = i => order.indexOf(i) + 1;
      /* the XP cards in the table's order, the winner first (a computer seat has none) */
      const prog = merge(order.map(i => pl[i].cpu ? null : D.progress.award(pl[i].idx, "killer", xpKiller(pl[i], K[i], i === wi), { won: i === wi, taken: K[i].taken, best: K[i].best, lives: K[i].lives, n: N, place: pos(i) })));
      const mi = pl.findIndex(p => !p.cpu && p.idx === me);
      if(mi >= 0){
        const won = mi === wi;
        D.ball.log("killer", { score: K[mi].lives, max: LIVES, won, vs: true, mode: N + "p", level: c.tier, xp: xpKiller(pl[mi], K[mi], won), id, detail: { vs: and(pl.filter((p, i) => i !== mi).map(p => p.name)) },
          label: (won ? T("Won · ", "Gewonnen · ") + K[mi].lives + T(K[mi].lives === 1 ? " life left" : " lives left", K[mi].lives === 1 ? " leven over" : " levens over") : T(nth(pos(mi)) + " of " + N, nth(pos(mi)) + " van " + N)) + " · " + T(K[mi].taken + " taken", K[mi].taken + " gepakt") });
        D.ball.event("game_finish", { game: "killer", won, place: pos(mi), players: N, cpu: seats.filter(cpuSeat).length, taken: K[mi].taken, lives: K[mi].lives, right: pl[mi].qRight, asked: pl[mi].qAll });
      }
      const rows = order.map(i => ({ pos: pos(i), name: pl[i].name, pc: SEAT[i], me: !pl[i].cpu && pl[i].idx === me, p: pl[i], k: K[i] }));
      el.innerHTML = top(T("Result", "Uitslag"), "killer-head") +
        '<div class="g-body end fr-end"><p class="lbl">Killer · ' + T(N + " players", N + " spelers") + '</p>' +
        '<p class="verdict">' + esc(pl[wi].name) + T(" is the last one standing!", " blijft als laatste over!") + "</p>" +
        table(rows, [[T("No.", "Nr."), r => "D" + r.k.num], [T("Lives", "Levens"), r => r.k.lives], [T("Taken", "Gepakt"), r => r.k.taken], [T("Right", "Goed"), r => r.p.cpu ? "–" : r.p.qRight + "/" + r.p.qAll]]) +
        '<div class="prog-slot"></div><button class="go" id="share">' + T("Share", "Delen") + "</button>" +
        '<div class="row"><button class="go" id="again">' + T("Again, new numbers", "Nog een, nieuwe getallen") + '</button><a class="go ghost" href="#spelen">Menu</a></div></div>';
      D.fx.stagger(el.querySelector(".g-body"), ".verdict, .fr-tr, .row", 1);
      /* confetti only when the phone's owner is the last one standing (round 6: not on a loss) */
      const meWon = mi >= 0 && mi === wi;
      if(prog) call("progress", "render", [el.querySelector(".prog-slot"), prog, 900, { party: meWon }]);
      if(meWon){ D.sfx.good(); setTimeout(() => alive && D.fx.party(), 700); }
      shareBtn(el, () => ({ head: "Killer", verdict: pl[wi].name + T(" is the last one standing!", " blijft als laatste over!"), sub: T(N + " players · lives left", N + " spelers · levens over"),
        rows: rows.map(r => ({ pos: r.pos, name: r.name, me: r.me, val: r.k.lives })) }), "killer");
      el.querySelector("#again").onclick = () => { D.qs.load().then(() => alive && play(shuffle(seats), c)); };
    }

    /* a game left behind by a reload: the lives as they stood, then carry on (darts thrown after the answer are thrown
       again, as in the 501 Match) or a new one */
    function offer(s){
      const up = s.pl[s.turn] || s.pl[0];
      offerGame(el, { top: top("Killer", "killer-head"),
        board: liveBoard(s.pl.map((x, i) => ({ n: x.name, pc: SEAT[i], big: s.K[i].lives, s: "D" + s.K[i].num + (s.K[i].out ? T(" · out", " · eruit") : s.K[i].killer ? " · Killer" : "") }))),
        lead: s.fin ? T("It’s decided. The result is waiting.", "Het is beslist. De uitslag wacht.") : T(s.K.filter(x => !x.out).length + " left · ", s.K.filter(x => !x.out).length + " over · ") + esc(up.name) + T(" to throw", " gooit"),
        load: () => D.qs.load(),
        carry: () => {
          if(!alive) return;
          D.ball.event("game_resume", { game: "killer", players: s.pl.length });
          if(s.fin){ const pl = seatPl(s.seats); s.pl.forEach((x, i) => Object.assign(pl[i], x)); return result(pl, s.K, s.seats, s.id, s.c); }
          play(s.seats, s.c, s);
        },
        fresh: () => { liveClear("killer"); setup(); } });
    }

    const kept = liveGet("killer");
    if(kept) offer(kept); else setup();
    return () => { alive = false; if(E) E.stop(); call("caller", "stop", []); call("arena", "unmount", []); look(el, false); };
  };

  D.friends = { readPref, savePref, who, SEAT, CPU, shuffle, nth, and, top, table, merge, chip, line, tierChips, pickRow, look, shareBtn,
    killerVisit, killerNext, killerDraw, killerOver, killerAim, cpuSeat, xpMulti, xpKiller, BIG, LIVES, rulesMulti, rulesKiller,
    /* round 7: a game in play kept through a reload */
    LKEY, LIVE_GAMES, liveGet, liveSet, liveClear, liveList, liveRead, whoOf, offer: offerGame, liveBoard, tooLate };
})(window.DART);

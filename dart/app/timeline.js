/* TIMELINE (round 6, #timeline, game id timeline): put darts history in order. 156 cards (app/data/timeline.json, built
   by _tools/r6-build.js; every year read against the web on 6 Dec 2026, the log in _data/timeline-check.md): firsts,
   world titles, nine-darters, venue moves, the split, rules and formats, Oranje's moments, the women's game.
     A run (#timeline): one card starts the line with its year. Each new card goes in a gap: before, between or after the
       cards already there. Right and it stays; wrong and it jumps to its right place, marked, and costs one of three
       lives. The run ends at three misses (or when the box is empty). Your best run stays.
     Today's ten (#timeline-day): the same eleven cards for everyone today (a seeded deck by the date), ten to place, no
       lives; your first go of the day counts, after that it shows how it went.
   Exact years only; a card with the same year as its neighbour is right on either side.
   Saved: dart.timeline.v1 = { p: { player: { best, runs, days: { "YYYY-MM-DD": { s, n, g, done, xg } } } } } (sync).
   BALL: the phone's owner, game id "timeline": { score: right, max: cards placed (a run) or 10, mode: "run"/"day", xp }.
   Round 7: a run and today's ten survive a reload (dart.friendslive.v1, slots "timeline" and "tlday", this phone only,
   for the player who was playing): the line as it stood, the card in hand, the rest of the deck. */
(function(D){
  const T = D.T, L = a => T(a[0], a[1]), esc = s => D.esc(s), KEY = "dart.timeline.v1", LIVES = 3, DAYN = 10;
  let DATA = null, loading = null;
  function load(){
    if(DATA) return Promise.resolve(DATA);
    return loading = loading || fetch("app/data/timeline.json", { cache: "no-cache" }).then(r => { if(!r.ok) throw new Error("timeline"); return r.json(); }).then(use).catch(e => { loading = null; throw e; });
  }
  function use(j){ DATA = { cards: j.cards, byId: new Map(j.cards.map(c => [c.id, c])), cats: j.cats, asof: j.asof }; return DATA; }
  /* a seeded shuffle: the same deck on every phone for a day */
  const hash = s => { let h = 2166136261; for(const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  function rng(seed){ let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const shuffle = (a, r) => { a = a.slice(); r = r || Math.random; for(let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const dayKey = d => { d = d || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  /* today's deck: eleven cards from different years (the first starts the line) */
  function dayDeck(cards, key){
    const out = [], years = new Set();
    for(const c of shuffle(cards.slice().sort((a, b) => a.id < b.id ? -1 : 1), rng(hash("timeline-" + key)))){ if(years.has(c.y)) continue; years.add(c.y); out.push(c); if(out.length > DAYN) break; }
    return out;
  }

  /* ---------- the game (no DOM: _tests/r6-test.js) ---------- */
  function create(cards, mode, key){
    const deck = mode === "day" ? dayDeck(cards, key) : shuffle(cards);
    const first = deck.shift();
    return { mode, key: key || null, line: [{ c: first, ok: null }], deck, cur: deck.shift() || null, right: 0, miss: 0, lives: mode === "day" ? null : LIVES, marks: [], done: false, last: null };
  }
  /* is slot k (0 = before the first card, line.length = after the last) right for card c? Same years fit either side */
  const fits = (line, k, c) => (k === 0 || line[k - 1].c.y <= c.y) && (k === line.length || c.y <= line[k].c.y);
  const where = (line, c) => { let k = 0; while(k < line.length && line[k].c.y <= c.y) k++; return k; };
  function place(g, k){
    if(g.done || !g.cur) return null;
    const c = g.cur, ok = fits(g.line, k, c), at = ok ? k : where(g.line, c);
    g.line.splice(at, 0, { c, ok });
    g.marks.push(ok); g.last = { c, ok, at };
    if(ok) g.right++; else { g.miss++; if(g.lives != null) g.lives--; }
    g.cur = g.deck.shift() || null;
    if(!g.cur || (g.lives != null && g.lives <= 0) || (g.mode === "day" && g.marks.length >= DAYN)) g.done = true;
    return { ok, at };
  }
  /* a game as card ids, and back (round 7: kept through a reload) */
  const pack = g => ({ mode: g.mode, key: g.key, line: g.line.map(x => [x.c.id, x.ok]), deck: g.deck.map(c => c.id), cur: g.cur ? g.cur.id : null, right: g.right, miss: g.miss, lives: g.lives, marks: g.marks.slice(), done: g.done });
  function unpack(o, byId){
    const c = id => byId.get(id) || null;
    if(!o || !Array.isArray(o.line) || !Array.isArray(o.deck) || o.line.some(x => !c(x[0])) || o.deck.some(id => !c(id)) || (o.cur && !c(o.cur))) return null;
    return { mode: o.mode === "day" ? "day" : "run", key: o.key || null, line: o.line.map(x => ({ c: c(x[0]), ok: x[1] })), deck: o.deck.map(c), cur: o.cur ? c(o.cur) : null,
      right: o.right | 0, miss: o.miss | 0, lives: o.mode === "day" ? null : o.lives, marks: (o.marks || []).map(Boolean), done: !!o.done, last: null };
  }
  /* XP (DART's and BALL's): a run 20 + 8 a right card; today's ten 30 + 10 a right card, once a day; at most 150 */
  const xpOf = (mode, right) => Math.min(150, mode === "day" ? 30 + 10 * right : 20 + 8 * right);

  const readAll = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" && v.p && typeof v.p === "object" ? v : { p: {} }; } catch(e){ return { p: {} }; } };
  const mine = (all, p) => { const v = all.p[p] || {}; return { best: v.best | 0, runs: v.runs | 0, days: v.days && typeof v.days === "object" ? v.days : {} }; };
  const save = all => { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch(e){} };
  const dayOf = (p, key) => mine(readAll(), p).days[key] || null;
  /* the end: the best run kept, today's first go counted; XP and the one log to BALL */
  function finish(g, p){
    if(g.res) return g.res;
    if(p == null) p = D.store.me;
    const all = readAll(), v = mine(all, p), was = v.best;
    let counts = true, xp = 0;
    if(g.mode === "day"){
      const d = v.days[g.key];
      counts = !(d && d.done);
      if(counts) v.days[g.key] = { s: g.right, n: g.marks.length, g: g.marks.map(m => m ? 1 : 0).join(""), done: true, xg: 1 };
    } else { v.runs++; if(g.right > v.best) v.best = g.right; }
    all.p[p] = v; save(all);
    let prog = null;
    if(counts){
      xp = xpOf(g.mode, g.right);
      prog = D.progress.award(p, "timeline", xp, { mode: g.mode, right: g.right, n: g.marks.length });
      if(p === D.store.me) D.ball.log("timeline", { score: g.right, max: g.mode === "day" ? DAYN : g.marks.length, mode: g.mode, xp, id: "timeline-" + (g.mode === "day" ? g.key : Date.now().toString(36)),
        label: (g.mode === "day" ? T("Today’s ten · ", "De tien van vandaag · ") + g.right + "/" + DAYN : T("Run · ", "Run · ") + g.right + T(" in order", " op volgorde")) });
    }
    D.ball.event("game_finish", { game: "timeline", mode: g.mode, right: g.right, placed: g.marks.length, counted: counts });
    g.res = { right: g.right, best: v.best, newBest: g.mode === "run" && g.right > was, xp, prog, counts };
    return g.res;
  }
  const shareText = g => (g.mode === "day" ? T("DART Timeline · today’s ten ", "DART Tijdlijn · de tien van vandaag ") + g.right + "/" + DAYN : T("DART Timeline · ", "DART Tijdlijn · ") + g.right + T(" in order", " op volgorde")) + "\n" + g.marks.map(m => m ? "🟩" : "🟥").join("");

  /* ---------- the screen ---------- */
  const rules = () => T(
    "<p><b>Put darts history in order.</b> The line starts with one card and its year. Each new card goes in a gap: before, between or after the cards already there. Tap the gap.</p>" +
    "<p><b>A run:</b> right and the card stays with its year; wrong and it jumps to its right place, and you lose one of three lives. How long can you go?</p>" +
    "<p><b>Today’s ten:</b> the same cards for everyone today, ten to place, no lives. Your first go counts.</p>" +
    "<p>Every year was checked against the sources. A World Championship counts in the year of its final; a single match in the year it was played. Two cards with the same year fit either way round.</p>",
    "<p><b>Zet de dartsgeschiedenis op volgorde.</b> De lijn begint met één kaart en zijn jaartal. Elke nieuwe kaart gaat in een gat: ervoor, ertussen of erna. Tik op het gat.</p>" +
    "<p><b>Een run:</b> goed en de kaart blijft staan met zijn jaartal; fout en hij springt naar de goede plek, en je verliest een van je drie levens. Hoe ver kom je?</p>" +
    "<p><b>De tien van vandaag:</b> voor iedereen dezelfde kaarten vandaag, tien om te plaatsen, geen levens. Je eerste poging telt.</p>" +
    "<p>Elk jaartal is nagelezen in de bronnen. Een WK telt in het jaar van de finale; een losse partij in het jaar dat hij gespeeld werd. Twee kaarten met hetzelfde jaar passen allebei kanten op.</p>");

  D.timeline = function(el){
    let live = true, G = null;
    const NAME = () => T("Timeline", "Tijdlijn"), me = D.store.me;
    const top = () => '<div class="g-top">' + D.back("#spelen", "Menu") + "<b>" + NAME() + "</b><span></span></div>";
    const sub = location.hash.slice(1).split("-")[1] || "";
    el.innerHTML = top() + '<div class="g-body tl">' + D.skel("match", T("Fetching the cards…", "De kaarten ophalen…")) + "</div>";
    load().then(() => { if(!live) return; const k = kept(sub === "day" ? "day" : "run"); k ? offer(k) : sub === "day" ? start("day") : home(); })
      .catch(() => { if(live) el.querySelector(".g-body").innerHTML = D.empty(T("The cards won’t load. Try again in a moment.", "De kaarten laden niet. Probeer het zo nog eens.")); });

    function home(){
      G = null;
      const v = mine(readAll(), me), today = dayOf(me, dayKey());
      el.innerHTML = top() + D.band("timeline-head") + '<div class="g-body tl tl-home">' +
        '<p class="lead">' + T("Place each card on the line of years. " + DATA.cards.length + " moments, from the board’s numbers to last season.", "Zet elke kaart op de lijn van jaren. " + DATA.cards.length + " momenten, van de getallen op het bord tot vorig seizoen.") + "</p>" +
        '<div class="stats"><div><b>' + v.best + "</b><span>" + T("best run", "beste run") + "</span></div><div><b>" + v.runs + "</b><span>" + (v.runs === 1 ? T("run", "run") : T("runs", "runs")) + "</span></div><div><b>" + (today ? today.s + "/" + DAYN : "–") + "</b><span>" + T("today’s ten", "tien van vandaag") + "</span></div></div>" +
        '<div class="row"><button class="go" id="run">' + T("Start a run", "Begin een run") + '</button><button class="go ghost" id="day">' + (today ? T("Today’s ten: how it went", "De tien van vandaag: hoe het ging") : T("Today’s ten", "De tien van vandaag")) + "</button></div>" +
        D.rules(rules()) + '<p class="note">' + T("Every year checked on 6 December 2026.", "Elk jaartal nagelezen op 6 december 2026.") + "</p></div>";
      el.querySelector("#run").onclick = () => start("run");
      el.querySelector("#day").onclick = () => start("day");
      D.fx.stagger(el.querySelector(".g-body"), ".lead, .stats, .row", 0);
    }
    /* the slot a mode keeps itself in (round 7) */
    const slot = mode => mode === "day" ? "tlday" : "timeline";
    const keep = () => { const g = G;
      D.friends.liveSet(slot(g.mode), { g: pack(g), own: me,
        line: g.done ? ["The result is waiting", "De uitslag wacht"] : g.mode === "day" ? ["Today’s ten · card " + (g.marks.length + 1) + " of " + DAYN, "De tien van vandaag · kaart " + (g.marks.length + 1) + " van " + DAYN] : ["Run · " + g.right + " right · " + g.lives + (g.lives === 1 ? " life" : " lives"), "Run · " + g.right + " goed · " + g.lives + (g.lives === 1 ? " leven" : " levens")] }); };
    /* a go left behind for this mode: a day's only on its own day, and only while that day hasn't counted */
    function kept(mode){
      const k = D.friends.liveGet(slot(mode)), g = k && unpack(k.g, DATA.byId);
      if(!g || g.mode !== mode || (!g.done && !g.cur)) return null;
      if(mode === "day" && (g.key !== dayKey() || (dayOf(me, g.key) || {}).done)){ D.friends.liveClear("tlday"); return null; }
      return g;
    }
    function start(mode){
      const key = dayKey(), d = mode === "day" ? dayOf(me, key) : null;
      G = create(DATA.cards, mode, key);
      if(d && d.done){ G.right = d.s; G.marks = String(d.g || "").split("").map(x => x === "1"); G.done = true; return end(false); }
      D.ball.event("game_start", { game: "timeline", mode });
      keep();
      draw();
    }
    /* a run (or today's ten) left behind by a reload: carry on, or a new run (today's ten: count what you have) */
    function offer(g){
      const day = g.mode === "day";
      D.friends.offer(el, { top: top() + D.band("timeline-head"),
        board: D.friends.liveBoard([{ n: day ? T("Today’s ten", "De tien van vandaag") : T("Your run", "Je run"), pc: "var(--p0)", big: g.right, s: day ? T("right · card ", "goed · kaart ") + (g.marks.length + 1) + T(" of ", " van ") + DAYN : T("right · ", "goed · ") + g.lives + T(g.lives === 1 ? " life left" : " lives left", g.lives === 1 ? " leven over" : " levens over") }]),
        lead: g.done ? T("The last card is down. The result is waiting.", "De laatste kaart ligt. De uitslag wacht.") : "“" + esc(L(g.cur.t)) + "”" + T(" is in your hand.", " ligt klaar."),
        freshTxt: day ? T("Stop: count what I have", "Stop: tel wat ik heb") : T("New run", "Nieuwe run"),
        carry: () => { if(!live) return; G = g; D.ball.event("game_resume", { game: "timeline", mode: g.mode }); g.done ? end(true) : draw(); },
        /* today's ten counts once: stopping it counts what was placed, as its own Stop does */
        fresh: () => { if(day){ G = g; G.done = true; return end(true); } D.friends.liveClear("timeline"); home(); } });
    }
    const card = (c, cls, year) => '<div class="tl-card' + (cls ? " " + cls : "") + '"><b class="tl-y">' + (year ? c.y : "?") + "</b><span>" + esc(L(c.t)) + "<small>" + esc(L(DATA.cats[c.c] || ["", ""])) + "</small></span></div>";
    const gap = k => '<button class="tl-gap" type="button" data-k="' + k + '" aria-label="' + T("Put it here", "Hier neerleggen") + '"><i></i><span>' + T("here", "hier") + "</span><i></i></button>";
    function draw(){
      const g = G, l = g.last;
      el.innerHTML = top() + '<div class="g-body tl tl-play">' +
        '<div class="tl-head"><p class="lbl">' + (g.mode === "day" ? T("Today’s ten · card ", "De tien van vandaag · kaart ") + (g.marks.length + 1) + T(" of ", " van ") + DAYN :
          T("Run · ", "Run · ") + g.right + T(" right", " goed") + ' <span class="tl-lives" aria-label="' + g.lives + T(" lives", " levens") + '">' + Array.from({ length: LIVES }, (_, i) => '<i class="' + (i < g.lives ? "on" : "") + '"></i>').join("") + "</span>") + "</p>" +
        card(g.cur, "cur", false) + "</div>" +
        (l ? '<p class="gmsg tl-say ' + (l.ok ? "ok" : "bad") + '" role="status">' + (l.ok ? T("Right: ", "Goed: ") + l.c.y + "." : T("Not there: it was ", "Niet daar: het was ") + l.c.y + ".") + "</p>" : '<p class="gmsg tl-say" role="status">' + T("Tap the gap where it belongs.", "Tik op het gat waar hij hoort.") + "</p>") +
        '<div class="tl-line">' + g.line.map((x, k) => gap(k) + card(x.c, (x.ok === true ? "ok" : x.ok === false ? "bad" : "start") + (l && l.at === k ? " fresh" : ""), true)).join("") + gap(g.line.length) + "</div>" +
        '<div class="row"><button class="go ghost" id="stop">' + (g.mode === "day" ? T("Stop: count what I have", "Stop: tel wat ik heb") : T("Stop the run", "Stop de run")) + "</button></div></div>";
      el.querySelectorAll(".tl-gap").forEach(b => b.onclick = () => {
        const r = place(G, +b.dataset.k);
        if(!r) return;
        keep();
        if(r.ok){ D.sfx.good(); D.fx.buzz(10); } else { D.sfx.bad(); D.fx.buzz([30, 40, 30]); }
        if(G.done) return setTimeout(() => live && end(true), r.ok ? 500 : 1100);
        draw();
        const f = el.querySelector(".tl-card.fresh"); if(f) try { f.scrollIntoView({ block: "nearest" }); } catch(e){}
      });
      el.querySelector("#stop").onclick = () => { G.done = true; end(true); };
    }
    function end(fresh){
      /* over: nothing left to carry on, before the one log to BALL */
      if(fresh) D.friends.liveClear(slot(G.mode));
      const g = G, res = fresh ? finish(g, me) : { right: g.right, best: mine(readAll(), me).best, counts: false }, text = shareText(g);
      el.innerHTML = top() + '<div class="g-body end tl">' +
        '<p class="lbl">' + (g.mode === "day" ? T("Today’s ten", "De tien van vandaag") + (fresh && !res.counts ? T(" · practice (your first go counted)", " · oefenen (je eerste poging telde)") : "") : T("Run over", "Run voorbij")) + "</p>" +
        '<p class="verdict">' + (g.mode === "day" ? g.right + "/" + DAYN : g.right + T(" in order", " op volgorde")) + "</p>" +
        '<p class="lead">' + (g.mode === "day" ? (g.right >= DAYN ? T("All ten. A historian.", "Alle tien. Een historicus.") : g.right >= 7 ? T("Good going.", "Goed bezig.") : T("Tomorrow, ten new ones.", "Morgen tien nieuwe.")) : res.newBest ? T("A new best run!", "Een nieuwe beste run!") : T("Your best run: ", "Je beste run: ") + res.best + ".") + "</p>" +
        '<div class="tl-marks" aria-hidden="true">' + g.marks.map(m => '<i class="' + (m ? "ok" : "bad") + '"></i>').join("") + "</div>" +
        (g.line.length > 1 ? '<div class="tl-line done">' + g.line.map(x => card(x.c, x.ok === true ? "ok" : x.ok === false ? "bad" : "start", true)).join("") + "</div>" : "") +
        '<div class="prog-slot"></div><p class="dy-line gline">' + esc(text).replace(/\n/g, "<br>") + '</p><button class="go" id="share">' + T("Share", "Delen") + "</button>" +
        '<div class="row"><button class="go ghost" id="again">' + (g.mode === "day" ? T("Start a run", "Begin een run") : T("Another run", "Nog een run")) + '</button><a class="go ghost" href="#spelen">Menu</a></div></div>';
      const btn = el.querySelector("#share");
      const pic = D.card.ready(() => D.card.timeline({ mode: g.mode, right: g.right, max: g.mode === "day" ? DAYN : g.marks.length, marks: g.marks, day: g.mode === "day" ? g.key : "", best: res.best }));
      btn.onclick = () => { D.ball.event("share", { game: "timeline", mode: g.mode }); D.card.share(pic, text, btn, NAME(), "dart-timeline.png"); };
      el.querySelector("#again").onclick = () => start("run");
      const ps = el.querySelector(".prog-slot");
      if(res.prog) D.progress.render(ps, res.prog, 700, { party: false }); else ps.remove();
      if(fresh && ((res.newBest && g.right >= 10) || (g.mode === "day" && g.right >= DAYN))) setTimeout(() => live && D.fx.party(), 300);
      D.fx.stagger(el.querySelector(".g-body"), ".verdict, .lead, .tl-marks, .tl-line, .dy-line, #share, .row", 0);
    }
    return () => { live = false; };
  };

  function cardText(){
    const v = mine(readAll(), D.store.me), d = dayOf(D.store.me, dayKey());
    return [v.best ? T("Best run " + v.best, "Beste run " + v.best) : "", d ? T("today " + d.s + "/" + DAYN, "vandaag " + d.s + "/" + DAYN) : ""].filter(Boolean).join(" · ");
  }
  D.timeline.ICON = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16h26"/><circle cx="8" cy="16" r="2.4"/><circle cx="16" cy="16" r="2.4"/><circle cx="24" cy="16" r="2.4"/><path d="M8 13.6V7h6M24 18.4V25h-6"/></svg>';
  Object.assign(D.timeline, { KEY, LIVES, DAYN, load, use, create, place, fits, where, dayDeck, dayKey, xpOf, finish, readAll, dayOf, shareText, cardText, rules, pack, unpack });
  Object.defineProperty(D.timeline, "data", { get: () => DATA });
})(window.DART);

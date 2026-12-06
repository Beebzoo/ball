/* THE DAILY THROW: one game a day for everyone, on the real board, in a fixed rotation (round 3, from 8 Dec 2026):
     checkout  Checkout of the day: one number from 61 to 170, nine darts to check it out (the daily since November)
     bob27     Bob's 27: three darts at each double, D1 to D20 and the bull; a hit adds the double, three misses take it off
     ladder    The 121 ladder: check out 121 within three visits and climb to 122, 123...; six visits in all
     nine      Nine-darter: 501 in nine darts; the score is what you scored
   Days before ROT0 were all Checkout of the day, and a played day keeps the game it was (rec.m), whatever the rotation says.
   A question comes before each visit (Bob's 27: before every third double) and sets the hand as in the 501 Match. The first
   go of the day counts from its first question; after it the same game is practice (other questions, nothing kept). The
   streak counts days with a counted go, whichever game it was. The throw is match.js's own, run as a mode (the top of
   match.js); this file only decides the scoring, the screens and what is kept.
   Stored per player under "dart.daily.v1": { p: { player: { "2026-11-06": { m, n, out, left, darts, right, asked, h, fin, lg, ... } } } }.
   A day is the phone's own calendar date, kept with a go from its start, so a go that runs past midnight stays on its day.
   A GO SURVIVES A RELOAD (round 3): the go as it stands at every visit and question is kept, on this phone only, under
   "dart.daylive.v1"; the day's screen and Home offer to carry on. A reload with a question open counts that question as too
   late, so a reload can't buy a question back. Leave ends the go for good (fin), and so does the next day. */
(function(D){
  const T = D.T, KEY = "dart.daily.v1", LIVE = "dart.daylive.v1", VISITS = 3, TIERS = ["easy", "medium", "hard"];
  const MONTHS = [["Jan", "jan"], ["Feb", "feb"], ["Mar", "mrt"], ["Apr", "apr"], ["May", "mei"], ["Jun", "jun"], ["Jul", "jul"], ["Aug", "aug"], ["Sep", "sep"], ["Oct", "okt"], ["Nov", "nov"], ["Dec", "dec"]];
  const pad = n => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  /* days counted from the calendar, so summer time can't skip one: the seed, and the way to step back a day */
  const dayNo = k => { const [y, m, d] = k.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
  const shift = (k, by) => new Date((dayNo(k) + by) * 864e5).toISOString().slice(0, 10);
  const stamp = k => { const [, m, d] = k.split("-").map(Number); return d + " " + T(MONTHS[m - 1][0], MONTHS[m - 1][1]); };
  /* every finish from 61 to 170 once before any comes back: a fixed shuffle, walked a day at a time */
  const ORDER = (() => { const ok = []; for(let n = 61; n <= 170; n++) if(D.co.possible(n)) ok.push(n); return ok.sort((a, b) => D.qs.hash("n" + a) - D.qs.hash("n" + b)); })();
  const number = k => ORDER[dayNo(k) % ORDER.length];

  /* ---------- the rotation ---------- */
  const ROT0 = "2026-12-08", ROT = ["checkout", "bob27", "ladder", "nine"];
  const gameOf = k => dayNo(k) < dayNo(ROT0) ? "checkout" : ROT[((dayNo(k) - dayNo(ROT0)) % ROT.length + ROT.length) % ROT.length];
  /* Bob's 27: the doubles in order, then the bull. The board's x01 count stays far from any finish (BIG), so nothing busts */
  const BOB = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 25], BIG = 1000;
  const dName = n => n === 25 ? "Bull" : "D" + n;
  /* each game: its name, the number it starts on, its visits, how many questions, and the big number on Home */
  const G = {
    checkout: { name: () => T("Checkout of the day", "Checkout van de dag"), start: k => number(k), visits: 3, qn: 3 },
    bob27: { name: () => "Bob’s 27", start: () => 27, visits: BOB.length, qn: 7 },
    ladder: { name: () => T("The 121 ladder", "De 121-ladder"), start: () => 121, visits: 6, qn: 6 },
    nine: { name: () => T("Nine-darter", "Negendarter"), start: () => 501, visits: 3, qn: 3 }
  };
  const gOf = r => G[r && r.m] ? r.m : "checkout";
  const nameOf = g => G[g].name();

  const read = () => { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch(e){} return s && s.p && typeof s.p === "object" ? s : { p: {} }; };
  let S = read(), shown = null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} };
  const days = p => S.p[p] || (S.p[p] = {});

  /* the go left behind by a reload: { v: 1, k, p, g, t, vi (visits thrown), pl (the player as match.js had it), q } */
  const readLive = () => { let s = null; try { s = JSON.parse(localStorage.getItem(LIVE) || "null"); } catch(e){} return s && s.v === 1 && s.k && s.pl && typeof s.pl === "object" ? s : null; };
  const clearLive = () => { try { localStorage.removeItem(LIVE); } catch(e){} };
  /* player p's go on day k can be carried on: it's today, it isn't finished, and this phone kept it */
  function liveOf(p, k){
    const s = readLive(), r = days(p)[k];
    return s && s.k === k && s.p === p && r && !r.fin && s.g === gOf(r) && k === today() ? s : null;
  }
  /* a kept go nobody came back to by the next day, or one whose day is over: it counts as it stood */
  function settle(p){
    const s = readLive();
    if(!s) return;
    const r = days(s.p)[s.k];
    if(s.k !== today() || !r || r.fin){
      if(r && !r.fin){ r.fin = 1; save(); }
      clearLive();
      if(s.p === p && r) logDay(p, s.k);
    }
  }

  /* days in a row with a counted go, up to day k; not thrown yet on k, then k - 1 still holds it */
  function streak(p, k){
    const d = days(p);
    let at = d[k] ? k : shift(k, -1), n = 0;
    while(d[at]){ n++; at = shift(at, -1); }
    return n;
  }
  function bestStreak(p){
    let best = 0, run = 0, prev = null;
    Object.keys(days(p)).sort().forEach(k => { run = prev && shift(prev, 1) === k ? run + 1 : 1; best = Math.max(best, run); prev = k; });
    return best;
  }
  /* the day's counted go: it exists from here on, so a second one can't take its place. null when there already is one */
  function begin(p, k){
    S = read();
    if(days(p)[k]) return null;
    const g = gameOf(k), n = G[g].start(k);
    const r = days(p)[k] = { m: g, n, out: false, left: n, darts: 0, right: 0, asked: 0 };
    if(g === "bob27") Object.assign(r, { pts: 27, at: 0, hit: 0 });
    if(g === "ladder") Object.assign(r, { rung: 121, top: 0, up: 0, rv: 0 });
    if(g === "nine") r.sc = 0;
    save();
    return r;
  }
  /* XP for BALL's Quiz table, the counted go only (BALL's cap for the daily: 150).
     Checkout: 40 for playing, 15 a right answer, and for checking out 35 plus 5 for every dart left over.
     Nine-darter: 40, 15 a right answer, a tenth of what you scored, 15 more for the nine-darter itself.
     The ladder: 40, 10 a right answer, 25 a rung. Bob's 27: 40, 8 a right answer, a fifteenth of the points */
  const xpOf = r => {
    const g = gOf(r), right = r.right || 0;
    const x = g === "nine" ? 40 + 15 * right + Math.floor((r.sc || 0) / 10) + (r.out ? 15 : 0)
      : g === "ladder" ? 40 + 10 * right + 25 * (r.up || 0)
      : g === "bob27" ? 40 + 8 * right + Math.floor(Math.max(0, r.pts || 0) / 15)
      : 40 + 15 * right + (r.out ? 35 + 5 * Math.max(0, 9 - (r.darts || 9)) : 0);
    return Math.min(150, x);
  };
  /* what the go says, in a few words (BALL's Your games, the share line, Home) */
  function sayGo(r){
    const g = gOf(r);
    if(g === "nine") return r.out ? T("a nine-darter!", "een negendarter!") : T((r.sc || 0) + " scored", (r.sc || 0) + " gegooid");
    if(g === "ladder") return r.up ? T("up to " + r.top, "tot " + r.top) : T("stayed on 121", "bleef op 121");
    if(g === "bob27"){
      if(r.pts <= 0) return T("out at " + dName(BOB[Math.max(0, r.at - 1)]), "eruit bij " + dName(BOB[Math.max(0, r.at - 1)]));
      return r.at >= BOB.length ? T(r.pts + " points", r.pts + " punten") : T(r.pts + " points, stopped at " + dName(BOB[r.at]), r.pts + " punten, gestopt bij " + dName(BOB[r.at]));
    }
    return r.out ? T("out in " + r.darts + " darts", "uit in " + r.darts + " pijlen") : T("not out, " + r.left + " left", "niet uit, nog " + r.left);
  }
  const scoreOf = r => { const g = gOf(r); return g === "nine" ? r.sc || 0 : g === "ladder" ? r.top || 0 : g === "bob27" ? Math.max(0, r.pts || 0) : r.out ? r.darts : 0; };
  /* the day's counted go, to BALL (Your games, the Quiz table), once: when its result shows, or on Home after a Stop or a
     day nobody carried on (it counts from the first question). Marked on the day (lg) only once BALL's bridge took it.
     While the go can still be carried on, it waits */
  function logDay(p, k){
    const r = days(p)[k];
    if(!r || liveOf(p, k)) return null;
    const prog = grant(p, k, r);
    if(r.lg || !D.ball || !D.ball.on) return prog;
    r.lg = 1; save();
    const g = gOf(r);
    D.ball.log("daily", { score: scoreOf(r), max: g === "nine" ? 501 : 0, xp: xpOf(r), mode: g, level: g === "checkout" ? (r.out ? "out" : "not_out") : null, id: "daily-" + k + "-" + p,
      label: (g === "checkout" ? r.n : nameOf(g)) + " · " + sayGo(r) + " · " + r.right + "/" + r.asked + D.T(" right", " goed") });
    return prog;
  }
  /* DART's own XP and trophies for the counted go (round 4), once (xg on the day): the same XP BALL is sent, also on its own */
  function grant(p, k, r){
    if(r.xg || !D.progress || !D.progress.award) return null;
    r.xg = 1; save();
    const games = Object.keys(G).filter(g => Object.values(days(p)).some(x => x && gOf(x) === g));
    return D.progress.award(p, "daily", xpOf(r), { m: gOf(r), streak: streak(p, k), games, out: !!r.out });
  }
  /* one line for the group chat: no route, no questions */
  function shareLine(k, r, st){
    const g = gOf(r), tail = " · " + T("streak ", "reeks ") + st;
    if(g === "checkout") return "DART " + stamp(k) + " · " + r.n + (r.out ? T(" in " + r.darts + " darts", " in " + r.darts + " pijlen") : T(" not out", " niet uit")) + tail;
    return "DART " + stamp(k) + " · " + nameOf(g) + " · " + sayGo(r) + tail;
  }
  const inRow = n => n === 1 ? T("1 day in a row", "1 dag op rij") : T(n + " days in a row", n + " dagen op rij");
  const up1 = s => s.charAt(0).toUpperCase() + s.slice(1);
  const outText = r => gOf(r) === "checkout" ? (r.out ? T("Out in " + r.darts + " darts", "Uit in " + r.darts + " pijlen") : T("Not out", "Niet uit")) : up1(sayGo(r));
  /* the line on Home before the go */
  const pitch = g => ({
    checkout: T("Nine darts. Today’s first go counts", "Negen pijlen. Je eerste poging vandaag telt"),
    bob27: T("Three darts at every double. Don’t drop to zero", "Drie pijlen op elke dubbel. Zak niet naar nul"),
    ladder: T("Check out 121, then climb. Six visits", "Gooi 121 uit en klim. Zes beurten"),
    nine: T("501 in nine darts. How close do you get?", "501 in negen pijlen. Hoe dichtbij kom jij?")
  })[g];

  /* the card in Home's Today block */
  function card(){
    S = read();
    const k = today(), p = D.store.me;
    settle(p);
    const r = days(p)[k], st = streak(p, k), g = r ? gOf(r) : gameOf(k), live = r && liveOf(p, k), over = r && !live;
    shown = k;
    logDay(p, k);
    const t = live ? T("Your go is waiting: carry on", "Je poging wacht: speel verder") + "<br>" + inRow(st)
      : r ? outText(r) + "<br>" + inRow(st) : st ? pitch(g) + "<br>" + inRow(st) + T(". Throw today to keep it", ". Gooi vandaag om hem te houden") : pitch(g);
    const big = over && g !== "checkout" ? scoreOf(r) : G[g].start(k), lit = over && (g === "checkout" ? r.out : scoreOf(r) > 0);
    return '<a class="cod dy-card' + (over ? " done" : "") + '" href="#daily" data-photo="daily" data-game="' + g + '"><span class="cod-board">' + D.board.svg() + '</span><span class="cod-txt"><span class="lbl">' + nameOf(g) + '</span><span class="cod-t"><span>' + t + '</span></span></span><b class="chalk' + (lit ? " out" : "") + '">' + big + "</b></a>";
  }
  /* a phone that stays open overnight: Home catches up with the date when you come back to it */
  if(typeof document !== "undefined") document.addEventListener("visibilitychange", () => {
    if(!document.hidden && shown && shown !== today() && document.querySelector(".dy-card")) D.go(location.hash || "#spelen");
  });

  /* ---------- the mode for match.js ----------
     n = the number it starts on, rec gets the go after every visit, qs = the day's rows (none: practice), g = the game,
     at = { vi, q } to carry on a kept go. Bob's 27 and the ladder keep their own count in rec too, so a kept go has it */
  function mode(n, rec, qs, done, g, at){
    g = G[g] ? g : "checkout";
    const GM = G[g];
    let v = at ? at.vi : 0, last = null, hand = at && at.q && at.q.grade != null ? at.q : null;
    const qi = () => g === "bob27" ? Math.floor(v / 3) : v;
    const aimD = () => ({ m: 2, n: BOB[Math.min(rec.at, BOB.length - 1)] });
    if(g === "bob27" && rec.pts == null) Object.assign(rec, { pts: 27, at: 0, hit: 0 });
    if(g === "ladder" && rec.rung == null) Object.assign(rec, { rung: 121, top: 0, up: 0, rv: 0 });
    const m = {
      pref: { vs: "solo", friend: -1, best: 1, start: g === "bob27" ? BIG : n, tier: "pick", clock: 15, last: {} },
      head(){
        const at = Math.min(v + 1, GM.visits), pr = qs ? "" : T("Practice · ", "Oefenen · ");
        if(g === "bob27") return pr + dName(aimD().n) + " · " + at + T(" of ", " van ") + GM.visits;
        if(g === "ladder") return pr + rec.rung + " · " + T("visit ", "beurt ") + at + T(" of ", " van ") + GM.visits;
        return pr + T("Visit ", "Beurt ") + at + T(" of ", " van ") + GM.visits;
      },
      tier: () => TIERS[qi() % TIERS.length],
      question(){
        if(!qs) return D.qs.pick("alles", TIERS[qi() % TIERS.length], 1, "darts")[0];
        const q = qs[qi() % qs.length];
        D.qs.asked([q.id]);
        return q;
      },
      visit(p, how, darts, thrown){
        v++;
        Object.assign(rec, { darts: rec.darts + (how === "bust" ? VISITS : darts), left: p.left, out: how === "out", right: p.qRight, asked: p.qAll,
          /* where the darts landed (board mm and the bed), for the share picture */
          h: (p.hits || []).slice(0, GM.visits * 3).map(x => [x[0], x[1], x[2]]) });
        let more = v < GM.visits;
        last = null;
        if(g === "nine") rec.sc = rec.n - p.left;
        if(g === "ladder"){
          rec.out = false;
          if(how === "out"){ rec.up++; rec.top = rec.rung; rec.rung++; rec.rv = 0; p.left = rec.rung; p.missD = 0; last = { b: String(rec.top), s: T("Up a rung: " + rec.rung + " next", "Een trede hoger: nu " + rec.rung), cls: "max" }; }
          else if(++rec.rv >= VISITS){ rec.rv = 0; p.left = rec.rung; p.missD = 0; last = { b: String(rec.rung), s: T("Three visits gone: " + rec.rung + " again", "Drie beurten op: opnieuw " + rec.rung), cls: "bust" }; }
          rec.left = p.left;
        }
        if(g === "bob27"){
          const d = aimD().n, val = d === 25 ? 50 : 2 * d, hits = (thrown || []).filter(x => !x.bo && !x.robin && x.m === 2 && x.n === d).length, by = hits ? hits * val : -val;
          rec.pts += by; rec.hit += hits; rec.at++; p.left = BIG;
          rec.left = rec.pts; rec.out = rec.pts > 0 && rec.at >= BOB.length;
          last = { b: (by > 0 ? "+" : "−") + Math.abs(by), s: hits ? hits + " × " + dName(d) : T(dName(d) + " missed", dName(d) + " gemist"), cls: by > 0 ? "max" : "bust" };
          if(rec.pts <= 0){ more = false; last.s = T("Down to zero: it’s over", "Naar nul: het is voorbij"); }
        }
        save();
        return more;
      },
      pop: () => last,
      climb: g === "ladder",
      end: done
    };
    if(g === "bob27") Object.assign(m, {
      /* a question before D1, D4, D7...: its hand holds for three doubles */
      ask: () => v % 3 === 0,
      left: () => rec.pts,
      sbx: () => "<em>" + dName(aimD().n) + '</em><span class="ag">' + T("doubles hit ", "dubbels raak ") + rec.hit + "</span>",
      target: () => ({ d: aimD(), say: "Bob’s 27 · " + T("aim at", "mik op") }),
      aims: () => [aimD()]
    });
    /* the counted go keeps itself for a reload, on this phone only: the player as match.js has them, the visits thrown, and
       the question: open (a reload then makes it too late), answered (its hand), or Bob's hand that holds for three doubles */
    if(qs) m.keep = (pl, over) => {
      let q = null;
      if(over.open) q = { open: over.open };
      else if(over.q && over.q.grade != null) q = hand = { grade: over.q.grade, tier: over.q.tier };
      else if(g === "bob27" && v % 3 !== 0) q = hand;
      try { localStorage.setItem(LIVE, JSON.stringify({ v: 1, k: m.day, p: m.player, g, t: Date.now(), vi: v, pl, q })); } catch(e){}
    };
    return m;
  }
  /* a kept go back on the board: the player as they were, and the hand of the answered question. A question left open by
     the reload counts as too late: the hand of a missed answer, the question asked, momentum gone */
  function snapOf(s){
    const pl = Object.assign({}, s.pl);
    let q = s.q && s.q.grade != null ? { grade: s.q.grade, tier: s.q.tier } : null;
    if(s.q && s.q.open){ q = { grade: D.hand.gradeFor(s.q.open, 3), tier: s.q.open }; pl.qAll = (pl.qAll || 0) + 1; pl.right = false; pl.mom = 0; }
    return { v: 1, mode: 1, id: "daily-" + s.k, pl: [pl], q, leg: 1, starter: 0, turn: 0 };
  }

  /* how each game reads on its intro: three facts, a lead and the full How to play */
  const facts = g => ({
    checkout: [["9", T("darts, in three visits", "pijlen, in drie beurten")], ["3", T("questions, one per visit", "vragen, één per beurt")], ["1", T("go that counts", "poging die telt")]],
    bob27: [["27", T("points to start", "punten om te beginnen")], ["21", T("doubles, three darts each", "dubbels, drie pijlen per dubbel")], ["7", T("questions, one per three doubles", "vragen, één per drie dubbels")]],
    ladder: [["121", T("the first rung", "de eerste trede")], ["6", T("visits, three a rung", "beurten, drie per trede")], ["6", T("questions, one per visit", "vragen, één per beurt")]],
    nine: [["501", T("to throw", "om uit te gooien")], ["9", T("darts, in three visits", "pijlen, in drie beurten")], ["3", T("questions, one per visit", "vragen, één per beurt")]]
  })[g];
  const lead = g => ({
    checkout: T("The answer sets your hand, as in the 501 Match: Easy first, Hard last. Your first go counts from the first question, also if you stop. After that you can practise.",
      "Het antwoord bepaalt je hand, net als in de 501 Match: eerst makkelijk, als laatste moeilijk. Je eerste poging telt vanaf de eerste vraag, ook als je stopt. Daarna kun je oefenen."),
    bob27: T("Bob Anderson’s practice game, the one the pros use. Every hit adds the double, three misses take it off. Drop to zero and it’s over.",
      "Het trainingsspel van Bob Anderson, dat de profs ook gooien. Elke treffer telt de dubbel erbij, drie missers halen hem eraf. Zak je naar nul, dan is het voorbij."),
    ladder: T("Check out 121 within three visits and you climb a rung: 122, then 123. Miss and you start that rung again. How high do you get?",
      "Gooi 121 uit binnen drie beurten en je klimt een trede: 122, dan 123. Lukt het niet, dan begin je die trede opnieuw. Hoe hoog kom jij?"),
    nine: T("The perfect leg: 501 in nine darts. Get as close as you can: your score is what you scored, and the dream is the whole 501.",
      "De perfecte leg: 501 in negen pijlen. Kom zo dichtbij als je kunt: je score is wat je gooit, en de droom is de hele 501.")
  })[g];
  const throwEN = "<p>Then touch the board, hold, and <b>let go when the ring turns gold</b>. A right answer steadies your hand, a wrong one shakes it.</p>";
  const throwNL = "<p>Raak dan het bord, houd vast en <b>laat los als de ring goud wordt</b>. Een goed antwoord maakt je hand vast, een fout laat hem trillen.</p>";
  const counts = () => T("<p><b>Your first go counts</b> from the first question, also if you stop. A reload doesn’t end it: come back and carry on (a question that was open counts as too late). After that you can practise, with other questions; nothing is kept.</p>" +
    "<p>The daily game turns every day: Checkout of the day, Bob’s 27, the 121 ladder and the nine-darter, the same for everyone. Every day with a counted go adds to your streak.</p>",
    "<p><b>Je eerste poging telt</b> vanaf de eerste vraag, ook als je stopt. Herladen beëindigt hem niet: kom terug en speel verder (een vraag die openstond, telt als te laat). Daarna kun je oefenen, met andere vragen; er wordt niets bewaard.</p>" +
    "<p>Het dagspel wisselt elke dag: Checkout van de dag, Bob’s 27, de 121-ladder en de negendarter, voor iedereen hetzelfde. Elke dag met een poging die telt, telt mee voor je reeks.</p>");
  function rules(g){
    const body = {
      checkout: T("<p>One number from 61 to 170, the same for everyone today. Check it out with nine darts: three visits of three, the last dart on a double (the bull counts as one). A bust costs the whole visit.</p><p>Before each visit comes a question: Easy first, then Medium, then Hard. The answer sets your hand, as in the 501 Match.</p>" + throwEN + "<p>Your score is the darts you used: out in fewer is better.</p>",
        "<p>Eén getal van 61 tot 170, vandaag voor iedereen hetzelfde. Gooi het uit met negen pijlen: drie beurten van drie, de laatste pijl op een dubbel (de bull telt als dubbel). Bust kost de hele beurt.</p><p>Voor elke beurt komt een vraag: eerst makkelijk, dan gemiddeld, dan moeilijk. Het antwoord bepaalt je hand, net als in de 501 Match.</p>" + throwNL + "<p>Je score is het aantal pijlen dat je nodig had: minder is beter.</p>"),
      bob27: T("<p>You start on 27 points. Three darts at double 1, then three at double 2, and so on to double 20 and the bull: 21 visits.</p><p>Every dart in the double adds its value: D7 is 14, the bull 50. Miss with all three and the double’s value comes off. Drop to zero or below and the game is over. Your score is the points you end on (the most is 1,437).</p><p>A question comes before D1, D4, D7 and every third double after: its answer sets your hand for those three doubles. The aim is on the double already: hold anywhere and <b>let go when the ring turns gold</b>.</p>",
        "<p>Je begint op 27 punten. Drie pijlen op dubbel 1, dan drie op dubbel 2, en zo verder tot dubbel 20 en de bull: 21 beurten.</p><p>Elke pijl in de dubbel telt zijn waarde erbij: D7 is 14, de bull 50. Mis je met alle drie, dan gaat de waarde van de dubbel eraf. Zak je naar nul of lager, dan is het spel voorbij. Je score is je eindstand (hoogstens 1.437).</p><p>Voor D1, D4, D7 en daarna elke derde dubbel komt een vraag: het antwoord bepaalt je hand voor die drie dubbels. Je mikt al op de dubbel: houd je vinger ergens op het bord en <b>laat los als de ring goud wordt</b>.</p>"),
      ladder: T("<p>Six visits, three darts each. Start on 121 and check it out, the last dart on a double (the bull counts as one). Out within three visits and you go up a rung: 122, then 123, and so on. Three visits without a checkout and you start that rung again.</p><p>A question comes before every visit: Easy, Medium, Hard, and round again. Your score is the highest number you checked out.</p>" + throwEN,
        "<p>Zes beurten van drie pijlen. Je begint op 121 en gooit hem uit, de laatste pijl op een dubbel (de bull telt als dubbel). Uit binnen drie beurten en je gaat een trede hoger: 122, dan 123, enzovoort. Drie beurten zonder uitgooi en je begint die trede opnieuw.</p><p>Voor elke beurt komt een vraag: makkelijk, gemiddeld, moeilijk, en weer van voren. Je score is het hoogste getal dat je uitgooide.</p>" + throwNL),
      nine: T("<p>501 to throw with nine darts, three visits of three, the last dart on a double. The pros’ way: 180, 180, then 141 (T20, T19, D12).</p><p>A question comes before each visit: Easy, then Medium, then Hard. Your score is what you scored, at most 501: check out in nine and that’s a nine-darter.</p>" + throwEN,
        "<p>501 uitgooien met negen pijlen, drie beurten van drie, de laatste pijl op een dubbel. Zoals de profs het doen: 180, 180 en dan 141 (T20, T19, D12).</p><p>Voor elke beurt komt een vraag: eerst makkelijk, dan gemiddeld, dan moeilijk. Je score is wat je gooit, hoogstens 501: uit in negen pijlen is een negendarter.</p>" + throwNL)
    }[g];
    return body + counts();
  }

  function screen(el){
    /* the 501 Match's look, for all three screens of the daily */
    el.classList.add("s-match"); document.body.classList.add("in-match");
    let alive = true, stop = null;
    const me = D.store.me, fx = D.fx;
    const leave = () => { if(stop){ stop(); stop = null; } };
    const top = (back, g) => '<div class="g-top">' + D.back("#spelen", back) + "<b>" + nameOf(g) + "</b><span></span></div>" + D.band("daily-head");
    const loading = (go, ld, then) => {
      go.disabled = true; ld.textContent = T("Loading questions…", "Vragen laden…");
      D.qs.load().then(() => alive && then()).catch(() => { go.disabled = false; ld.textContent = T("The questions won’t load. Try again in a moment.", "De vragen laden niet. Probeer het zo nog eens."); });
    };
    /* kept = a go carried on after a reload */
    function run(k, rec, kept){
      leave();
      const g = rec ? gOf(rec) : gameOf(k), n = rec ? rec.n : G[g].start(k);
      const go = rec || { darts: 0, left: n, right: 0, asked: 0, n };
      const m = mode(n, go, rec && D.qs.daily("darts", G[g].qn, dayNo(k)), () => {
        if(rec){ rec.fin = 1; save(); clearLive(); }
        result(k, rec, !rec && Object.assign({ m: g, n }, go));
      }, g, kept ? { vi: kept.vi, q: kept.q } : null);
      if(rec){
        m.day = k; m.player = me;
        /* Stop on a counted go says what it costs: it won't come back */
        m.sure = () => T("Sure? It counts", "Zeker? Hij telt");
        m.leave = () => { rec.fin = 1; save(); clearLive(); };
        if(kept) m.snap = snapOf(kept);
      }
      D.ball.event(kept ? "game_resume" : "game_start", { game: "daily", mode: g, counted: !!rec, n });
      stop = D.match(el, m);
    }
    function practice(k, btn){
      btn.disabled = true;
      D.qs.load().then(() => alive && run(k, null)).catch(() => { btn.disabled = false; });
    }
    function intro(){
      const k = today(), g = gameOf(k), st = streak(me, k);
      el.innerHTML = top("Menu", g) + '<div class="g-body dy dy-' + g + '"><p class="lbl">' + stamp(k) + T(" · the same for everyone", " · voor iedereen hetzelfde") + '</p>' +
        '<div class="dy-stage"><b class="chalk">' + G[g].start(k) + '</b><div class="dy-board">' + D.board.svg() + "</div></div>" +
        '<div class="facts">' + facts(g).map(([b, s]) => "<div><b>" + b + "</b><span>" + s + "</span></div>").join("") + "</div>" +
        '<p class="lead">' + lead(g) + "</p>" +
        (st ? '<p class="dy-st">' + inRow(st) + "</p>" : "") +
        /* How to play, the house's row at the foot */
        D.rules(rules(g)) +
        '<div class="d-goon hs-sticky"><button class="go" id="go">Game on</button><p class="count" id="ld"></p></div></div>';
      const go = el.querySelector("#go");
      go.onclick = () => {
        /* left open past midnight: show the new game first */
        if(today() !== k) return intro();
        loading(go, el.querySelector("#ld"), () => { const rec = begin(me, k); rec ? run(k, rec) : open(); });
      };
      fx.stagger(el.querySelector(".g-body"), null, 0);
    }
    /* a go left by a reload: where it stood, and carry on */
    function waiting(k, s){
      const r = days(me)[k], g = gOf(r);
      el.innerHTML = top("Menu", g) + '<div class="g-body dy dy-wait"><p class="lbl">' + T("Your go is waiting", "Je poging wacht op je") + " · " + stamp(k) + '</p>' +
        '<div class="dy-stage"><b class="chalk">' + (g === "bob27" ? r.pts : g === "ladder" ? r.rung : s.pl.left) + '</b><div class="dy-board">' + D.board.svg() + "</div></div>" +
        '<p class="lead">' + T("Visit " + (s.vi + 1) + " of " + G[g].visits + ". It still counts: carry on where you were.", "Beurt " + (s.vi + 1) + " van " + G[g].visits + ". Hij telt nog: speel verder waar je was.") +
        (s.q && s.q.open ? " " + T("The question that was open counts as too late.", "De vraag die openstond, telt als te laat.") : "") + "</p>" +
        D.rules(rules(g)) +
        '<div class="d-goon hs-sticky"><button class="go" id="go">' + T("Carry on", "Verder spelen") + '</button><p class="count" id="ld"></p></div></div>';
      const go = el.querySelector("#go");
      go.onclick = () => loading(go, el.querySelector("#ld"), () => { const now = liveOf(me, k); now ? run(k, days(me)[k], now) : open(); });
      fx.stagger(el.querySelector(".g-body"), null, 0);
    }
    function verdict(r){
      const g = gOf(r);
      if(g === "nine") return r.out ? T("A nine-darter. Frame it.", "Een negendarter. Inlijsten.") : r.sc >= 360 ? T("Two big visits. Lovely.", "Twee dikke beurten. Prachtig.") : r.sc >= 250 ? T("Solid scoring.", "Degelijk gegooid.") : T("The board won today.", "Het bord won vandaag.");
      if(g === "ladder") return r.up >= 2 ? T("Climbing like a pro.", "Klimmen als een prof.") : r.up ? T("One rung up.", "Eén trede hoger.") : T("121 held firm today.", "121 hield vandaag stand.");
      if(g === "bob27") return r.out ? T("All the way round. Bob would be proud.", "Helemaal rond. Bob zou trots zijn.") : r.pts > 0 ? T("You left it early. It still counts.", "Vroeg gestopt. Hij telt wel.") : r.at >= 10 ? T("Past halfway. Respect.", "Over de helft. Respect.") : T("Bob’s 27 bites.", "Bob’s 27 bijt.");
      if(!r.out) return r.darts < 9 ? T("You left the oche. It still counts.", "Van de oche gelopen. Hij telt wel.") : T("Not today.", "Vandaag niet.");
      return r.darts === D.co.minDarts(r.n) ? T("As fast as it can be done.", "Sneller kan niet.") : r.darts <= 6 ? T("Lovely finishing.", "Mooi uitgegooid.") : T("Got there.", "Toch uit.");
    }
    /* the three figures under the result */
    function stats(r, st){
      const g = gOf(r), cell = (b, s) => "<div><b>" + b + "</b><span>" + s + "</span></div>";
      const q = cell(r.right + "/" + r.asked, T("questions right", "vragen goed")), s = cell(st, T("in a row · best ", "op rij · record ") + bestStreak(me));
      if(g === "nine") return cell(r.sc || 0, T("of 501 scored", "van 501 gegooid")) + q + s;
      if(g === "ladder") return cell(r.up || 0, (r.up === 1 ? T("rung", "trede") : T("rungs", "treden")) + T(" climbed", " geklommen")) + q + s;
      if(g === "bob27") return cell(r.hit || 0, T("doubles hit", "dubbels raak")) + q + s;
      return cell(r.darts, T("darts used", "pijlen gebruikt")) + q + s;
    }
    const hero = r => gOf(r) === "checkout" ? r.n : scoreOf(r);
    /* the day's result; fresh = just finished, tried = a practice go just finished */
    function result(k, fresh, tried){
      const r = days(me)[k], st = streak(me, k), text = shareLine(k, r, st), now = k === today(), g = gOf(r);
      el.innerHTML = top("Menu", g) + '<div class="g-body dy-end"><p class="lbl">' + D.esc(D.store.players[me] || "") + " · " + stamp(k) + "</p>" +
        '<div class="score-hero"><p class="chalk huge">' + hero(r) + "</p><small>" + outText(r) + (g === "checkout" && !r.out ? T(", " + r.left + " left", ", nog " + r.left) : "") + "</small></div>" +
        '<p class="verdict">' + verdict(r) + "</p>" +
        (tried ? '<p class="dy-st">' + T("Practice: ", "Oefenen: ") + outText(tried).toLowerCase() + T(". Today’s result stays.", ". Je uitslag van vandaag blijft staan.") + "</p>" : "") +
        '<div class="stats">' + stats(r, st) + "</div>" + '<div class="prog-slot"></div>' +
        '<p class="dy-line" id="line">' + D.esc(text) + '</p><button class="go" id="share">' + T("Share", "Delen") + "</button>" +
        '<div class="row dy-row">' + (now ? '<button class="go ghost" id="again">' + T("Practice", "Oefenen") + "</button>" : "") + '<a class="go ghost" href="#spelen">Menu</a></div>' +
        '<p class="note">' + (now ? T("Tomorrow: ", "Morgen: ") + nameOf(gameOf(shift(k, 1))) + "." : T("Today’s game is ready.", "Het spel van vandaag staat klaar.")) + "</p></div>";
      const again = el.querySelector("#again"), btn = el.querySelector("#share");
      if(again) again.onclick = () => practice(k, again);
      /* the picture: the board with your darts and the score (card.js), drawn as the screen opens so the tap can share at once */
      const pic = D.card.ready(() => D.card.daily({ title: nameOf(g), n: hero(r), out: g === "checkout" ? r.out : scoreOf(r) > 0, darts: r.darts, left: r.left, right: r.right, asked: r.asked, hits: r.h, day: stamp(k), streak: st, how: g === "checkout" ? null : outText(r) }));
      btn.onclick = () => { D.ball.event("share", { game: "daily", mode: g }); D.card.share(pic, text, btn, nameOf(g), "dart-daily.png"); };
      fx.stagger(el.querySelector(".g-body"), ".verdict, .stats, .dy-line, #share, .dy-row, .note", 2);
      /* the XP bar the first time the result shows (logDay gives it once) */
      const prog = logDay(me, k), slot = el.querySelector(".prog-slot");
      if(prog) D.progress.render(slot, prog, 800, { party: false }); else slot.remove();
      if(fresh) D.ball.event("game_finish", { game: "daily", mode: g, out: !!r.out, darts: r.darts, right: r.right, score: scoreOf(r) });
      else if(tried) D.ball.event("game_finish", { game: "daily", mode: g, practice: true, score: scoreOf(tried) });
      if(fresh && (g === "checkout" ? r.out : g === "nine" ? r.out || r.sc >= 360 : g === "ladder" ? r.up > 0 : r.pts > 0)){ D.sfx.good(); setTimeout(() => alive && fx.party(), 500); }
    }
    /* the day as it stands: a go to carry on, the result, or the intro. A go with nothing kept (a Stop, or a go from before
       round 3) is over */
    function open(){
      S = read(); settle(me);
      const k = today(), r = days(me)[k], s = r && liveOf(me, k);
      if(s) return waiting(k, s);
      if(r && !r.fin){ r.fin = 1; save(); }
      return r ? result(k) : intro();
    }
    open();
    return () => { alive = false; leave(); };
  }

  /* today's go is in and over (the tab bar's raised Play turns into a Quick match) */
  const done = () => { S = read(); const k = today(), r = days(D.store.me)[k]; return !!r && !liveOf(D.store.me, k); };
  D.daily = { card, screen, today, done, dayNo, shift, number, streak, bestStreak, begin, shareLine, mode, xpOf, logDay, gameOf, liveOf, snapOf, settle, sayGo, scoreOf,
    ROT0, ROT, GAMES: G, BOB, LIVE, name: nameOf, _reload: () => { S = read(); } };
})(window.DART);

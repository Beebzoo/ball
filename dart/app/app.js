/* DART shell: the router, the three tabs (Play, Scores, Me), the rooms and shared helpers. Snooker and the poule are parked (D.SNOOKER, D.POULE, store.js).
   First open: one screen that asks your name (hello), then Play.
   Rooms: the oche (darts) and the table (snooker). At first open each player picks a sport
   (darts, snooker or both, D.store.sport); Play opens in that player's room, the other room
   is one tap away (#spelen-oche, #spelen-tafel).
   Routes: #spelen  #quiz  #checkout(-race)  #match  #daily  #guess  #palace  #multi  #killer  #pub  #lists(-each)  #timeline(-day)  #nleng  (darts)  #squiz  #frame  (snooker)  #poule
           #stand  #ik  #stats(-player index(-sport))
   Every text goes through T(english, dutch); the language is set on Me (default English). */
(function(D){
  const app = document.getElementById("app"), tabs = document.getElementById("tabs");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  D.esc = esc;
  const T = D.T, fx = D.fx;
  /* a whole address, not a bare #: a bare one is read against whichever page is running the script */
  /* mine: the last address DART itself went to; anything else came from outside (BALL setting the frame's hash) */
  let mine = null;
  const stay = h => { mine = h; location.replace(location.href.split("#")[0] + h); };
  D.go = h => { if(location.hash === h){ mine = h; route(); } else if(D.EMBED) stay(h); else location.hash = h; };
  /* In BALL's frame the hash adds no history: the phone's back belongs to BALL and goes straight back to it. */
  if(D.EMBED) document.addEventListener("click", e => {
    const a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if(a){ e.preventDefault(); stay(a.getAttribute("href")); }
  }, true);
  /* out of sight it stays loaded, so a leg isn't lost, and it stays quiet */
  window.addEventListener("message", e => {
    if(e.origin !== location.origin || !e.data || !e.data.ball) return;
    D.hidden = e.data.ball === "hide";
    if(D.hidden) D.caller.stop();
    D.sfx.sight();
    /* the question clocks stop while out of sight (clock.js) */
    D.sight.tell();
  });
  const toBall = e => { if(D.EMBED){ e.preventDefault(); parent.postMessage({ to: "ball" }, location.origin); } };

  /* THE LOW-END MODE, as BALL's and RACKET's (body.lowend): BALL's "Lighter effects" setting when DART runs in its frame
     (the same storage, ball4-feel .low), else a phone with four cores or fewer. Solid surfaces where there was a blur,
     fewer pieces of confetti, a quieter arena, no sweeps */
  D.lite = (() => {
    try { const f = JSON.parse(localStorage.getItem("ball4-feel") || "{}"); if(typeof f.low === "boolean") return f.low; } catch(e){}
    try { return !!(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4); } catch(e){ return false; }
  })();
  document.body.classList.toggle("lowend", D.lite);
  /* a press shows the moment a finger lands: iOS only runs :active with a touch listener on the page */
  document.addEventListener("touchstart", () => {}, { passive: true });
  /* scrolled: a scrim under the phone's top bar, so the page goes under it instead of running into the clock */
  let scrolled = false;
  window.addEventListener("scroll", () => { const v = window.scrollY > 8; if(v !== scrolled){ scrolled = v; document.body.classList.toggle("scrolled", v); } }, { passive: true });

  /* a skeleton with the shape of what is coming (BALL's rows, not a spinner): tiles, chips and the go-on button, or a
     setup's rows. The sweep moves by transform only, and stands still under reduced motion and in the low-end mode */
  D.skel = (kind, say) => {
    const b = (cls, n) => Array.from({ length: n || 1 }, () => '<i class="sk ' + cls + '"></i>').join("");
    return '<div class="skel" aria-busy="true">' +
      (kind === "match" ? b("sk-row", 6) + b("sk-btn") :
        '<div class="sk-row3">' + b("sk-tile", 3) + "</div>" + b("sk-h") + '<div class="sk-chips">' + b("sk-chip", 9) + "</div>" + b("sk-h") + '<div class="sk-chips">' + b("sk-chip", 4) + "</div>" + b("sk-btn")) +
      '<p class="sk-say" role="status">' + say + "</p></div>";
  };
  /* nothing to show, or it didn't load: a quiet card that says why */
  D.empty = say => '<p class="empty">' + say + "</p>";

  /* a player's round badge: the first letter in their colour */
  D.av = i => '<i class="av p' + (i % 3) + '">' + esc((D.store.players[i] || "?").trim().charAt(0).toUpperCase() || "?") + "</i>";

  /* THE LOGO (look/tile, BALL's family of tiles, 9 Dec 2026): the tile (the board breaking out of a navy tile with DART's
     stripes) beside a page's title, as BALL's header has its tile; on Home the whole logo, the tile and the word, cut to
     its artwork (app/logo/dart-dark.svg, 246.08 × 100). The raised Play keeps today's small board (app/logo/mark.svg), as
     BALL's Play has the ball alone */
  D.LOGO = "app/logo/tile.svg";
  D.LOCKUP = "app/logo/dart-dark.svg";
  D.logo = cls => '<img class="d-logo' + (cls ? " " + cls : "") + '" src="' + D.LOGO + '" alt="" width="40" height="40" draggable="false">';
  /* the mark, with the page's title; on Home the logo alone */
  const brand = title => '<a class="mark hs-mark' + (title ? "" : " d-home") + '" href="#spelen" aria-label="DART">' + (title ? D.logo() + '<b class="d-title">' + esc(title) + "</b>"
    : '<img class="d-lock" src="' + D.LOCKUP + '" alt="DART" width="738" height="300" draggable="false">') + "</a>";
  /* the header of a tab, BALL's: the mark and the title on the left; who is playing (to Me) and the ≡ menu on the right.
     The way back to BALL is the menu's first row (and the phone's back, in BALL's frame) */
  D.top = title => '<header class="top hs-head">' + brand(title) +
    '<a class="who hs-hbtn" href="#ik" aria-label="' + T("Me", "Ik") + " · " + esc(D.store.name) + '">' + D.av(D.store.me) + "</a>" +
    '<button class="hs-hbtn d-menu" type="button" aria-label="' + T("More from DART", "Meer van DART") + '" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></header>';

  /* ---------- the ≡ menu: a sheet like BALL's "More from BALL". BALL first (the way back), RACKET when DART runs on its
     own (BALL's frame only knows "back to BALL"), then Settings and How to play ---------- */
  let sheetEl = null;
  const onKey = e => { if(e.key === "Escape") closeSheet(); };
  /* it goes the way it came: down, with the scrim fading (at once under reduced motion, in the low-end mode, or when a
     new screen or sheet takes its place) */
  function closeSheet(now){
    if(!sheetEl) return;
    const w = sheetEl; sheetEl = null; document.removeEventListener("keydown", onKey);
    if(now === true || fx.calm() || D.lite){ w.remove(); return; }
    w.classList.add("out"); w.style.pointerEvents = "none"; setTimeout(() => w.remove(), 200);
  }
  /* pull a sheet down to close it (BALL's round 4): from the grabber anywhere, or from the sheet while it is scrolled to its
     top. It follows the finger down only; past 90 px, or a quick flick, it closes, else it springs back */
  function drag(sh){
    let y0 = null, t0 = 0, dy = 0;
    /* a sheet with nothing to scroll can be pulled from anywhere on it (on a phone the browser would take the gesture) */
    requestAnimationFrame(() => sh.classList.toggle("d-still", sh.scrollHeight <= sh.clientHeight + 1));
    sh.addEventListener("pointerdown", e => {
      if(e.pointerType === "mouse" || (sh.scrollTop > 0 && !e.target.closest(".hs-grab"))) return;
      if(e.target.closest("button, a, input, select")) return;
      y0 = e.clientY; t0 = performance.now(); dy = 0; sh.style.transition = "none";
    });
    sh.addEventListener("pointermove", e => {
      if(y0 == null) return;
      dy = Math.max(0, e.clientY - y0);
      if(dy > 4){ sh.style.transform = "translateY(" + dy + "px)"; if(sh.setPointerCapture) try { sh.setPointerCapture(e.pointerId); } catch(err){} }
    });
    const end = () => {
      if(y0 == null) return; y0 = null;
      const fast = dy / Math.max(1, performance.now() - t0) > 0.6;
      sh.style.transition = "transform var(--dur-sheet) var(--ease-out)";
      if(dy > 90 || (fast && dy > 24)){ sh.style.transform = "translateY(100%)"; closeSheet(); }
      else sh.style.transform = "";
    };
    sh.addEventListener("pointerup", end); sh.addEventListener("pointercancel", end);
  }
  function openSheet(title, inner){
    closeSheet(true);
    sheetEl = document.createElement("div");
    sheetEl.className = "hs-scrim d-sheet";
    sheetEl.innerHTML = '<div class="hs-sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><i class="hs-grab" aria-hidden="true"></i><h2>' + esc(title) + "</h2>" + inner + "</div>";
    sheetEl.addEventListener("click", e => { if(e.target === sheetEl || (e.target.closest && e.target.closest("a"))) closeSheet(); });
    document.body.appendChild(sheetEl);
    document.addEventListener("keydown", onKey);
    drag(sheetEl.querySelector(".hs-sheet"));
    return sheetEl;
  }
  D.closeSheet = closeSheet;
  D.sheet = openSheet;
  /* A GAME'S TITLE ROW (phase 2): BALL's chevron on the left, no box; the title in the middle, a pill on the right */
  D.CHEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  D.back = (href, label) => '<a class="back hs-back" href="' + href + '" aria-label="' + esc(label) + '">' + D.CHEV + "</a>";
  /* a game page's PHOTO SLOT: the band behind its title row (empty: the board's glow shows). Listed in look.css */
  D.band = slot => '<div class="d-band" data-photo="' + slot + '" aria-hidden="true"></div>';
  /* How to play at the foot of a game's page (BALL's b4RulesHTML): one row, the rules in a sheet */
  D.rules = html => '<div class="hs-rows d-rules-w"><button class="hs-row d-rules" type="button"><span><b>' + T("How to play", "Hoe speel je") + "</b></span></button></div>" +
    '<template class="d-rules-t">' + html + "</template>";
  const row = (cls, href, ic, b, s) => '<a class="hs-row ' + cls + '" href="' + href + '">' + ic + "<span><b>" + b + "</b>" + (s ? "<small>" + s + "</small>" : "") + "</span></a>";
  const line = d => '<svg class="d-ric" viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>";
  function menu(){
    /* in BALL (v2) the ball button at the left of the header is the way back, so the BALL row goes */
    const s = openSheet(T("More from DART", "Meer van DART"),
      (D.ball.v2 ? "" : '<div class="hs-rows">' +
        row("toball", "https://ballquiz.app/", '<img class="d-sport" src="app/logo/ball-tile.svg" alt="" aria-hidden="true">', "BALL", T("The football quiz", "De voetbalquiz")) +
        (D.EMBED ? "" : row("d-racket", "https://ballquiz.app/racket/", '<img class="d-sport" src="app/logo/racket-tile.svg" alt="" aria-hidden="true">', "RACKET", T("The tennis quiz", "De tennisquiz"))) +
      "</div>") + '<div class="hs-rows">' +
        row("", "#ik", line('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'), T("Settings", "Instellingen"), "") +
        '<button class="hs-row d-how" type="button">' + line('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.5"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>') + "<span><b>" + T("How to play", "Hoe speel je") + "</b></span></button>" +
      "</div>");
    s.querySelector(".d-how").onclick = howTo;
  }
  /* How to play: the games in a line each (the setups say the rest) */
  function howTo(){
    const g = (n, t) => '<div class="hs-row d-howrow"><span><b>' + n + "</b><small>" + t + "</small></span></div>";
    openSheet(T("How to play", "Hoe speel je"), '<div class="hs-rows">' +
      g(T("The daily throw", "De worp van de dag"), T("One game a day on the real board, the same for everyone: Checkout of the day, Bob’s 27, the 121 ladder or the nine-darter, in turn. Today’s first go counts.", "Elke dag één spel op het echte bord, voor iedereen hetzelfde: Checkout van de dag, Bob’s 27, de 121-ladder of de negendarter, om de beurt. Je eerste poging vandaag telt.")) +
      g(T("Guess the darter", "Raad de darter"), T("One pro a day, six guesses. The tiles say how close you are: nation, born, world titles, best ranking, first World Championship on TV.", "Eén prof per dag, zes pogingen. De vakjes zeggen hoe dichtbij je zit: land, geboortejaar, wereldtitels, beste ranking, eerste WK op tv.")) +
      g(T("Quick match", "Snelle match"), T("One leg against a character from the pub, straight in.", "Eén leg tegen een type uit het café, meteen beginnen.")) +
      g(T("Road to the Palace", "Op weg naar het Paleis"), T("Seven knockout rounds to a title, the semi-final and final in sets. Lose once and the run is over. Saved after every round.", "Zeven knock-outrondes naar een titel, de halve finale en finale in sets. Eén keer verliezen en je run is voorbij. Na elke ronde bewaard.")) +
      g("Quiz", T("Ten questions, the faster you answer the more you score. Right within 4 seconds is 180.", "Tien vragen, snel antwoorden is meer punten. Binnen 4 seconden goed is 180.")) +
      g("501 Match", T("A real leg. A right answer gives a steady hand, a wrong one pulls into the 1. Hold the board and let go when the ring turns gold.", "Een echte leg. Goed antwoord is een vaste hand, fout trekt naar de 1. Houd het bord vast en laat los als de ring goud wordt.")) +
      g("Checkout", T("Check out the score on a double. Ten in a row or against the clock, alone or as a race with a friend.", "Gooi de score uit, op een dubbel. Tien stuks of tegen de klok, alleen of als race tegen een vriend.")) +
      g(T("Match for 3–4", "Match voor 3–4"), T("One leg of 301 or 501 for three or four on one phone, in a drawn order. Pass the phone before every visit; a question sets each hand. First to check out wins.", "Eén leg 301 of 501 met drie of vier man op één telefoon, in een gelote volgorde. Geef de telefoon door voor elke beurt; een vraag bepaalt elke hand. Wie het eerst uitgooit, wint.")) +
      g("Killer", T("Three to six players, a drawn number each and three lives. Hit your own double to become a killer, then hit the others’ doubles to take their lives. A killer’s own double costs a life. Last one standing wins. Computer characters can take seats too.", "Drie tot zes spelers, ieder een geloot getal en drie levens. Raak je eigen dubbel en je bent killer, raak dan de dubbels van de rest om hun levens te pakken. Je eigen dubbel kost een killer een leven. Wie als laatste overblijft, wint. Computertypes kunnen ook meedoen.")) +
      g(T("Top 10s", "Top 10’s"), T("Name everyone on a list. A top 10 has three darts: a name not on it costs one. A list of all of them runs against the clock. Gold for the whole list. One name each is the same with friends: miss and you’re out.", "Noem iedereen op een lijst. Een top 10 heeft drie pijlen: een naam die er niet op staat kost er één. Een lijst van allemaal gaat tegen de klok. Goud voor de hele lijst. Om de beurt een naam is hetzelfde met vrienden: mis en je ligt eruit.")) +
      g(T("Timeline", "Tijdlijn"), T("Place each card in the gap where its year belongs. A run lasts three misses; today’s ten are the same for everyone.", "Leg elke kaart in het gat waar zijn jaartal hoort. Een run duurt drie missers; de tien van vandaag zijn voor iedereen hetzelfde.")) +
      g(T("Netherlands v England", "Nederland – Engeland"), T("Pick a side. Questions about your own country’s darts in turn, five each, then sudden death. Against the computer or a friend on one phone.", "Kies een kant. Om de beurt vragen over het darts van je eigen land, vijf per kant, dan sudden death. Tegen de computer of een vriend op één telefoon.")) +
      g(T("Pub quiz", "Kroegquiz"), T("Two to eight players or teams, rounds of darts questions, each team its own question in turn. Ten seconds: quick and right is 3 points. The last round counts double.", "Twee tot acht spelers of teams, rondes dartsvragen, elk team om de beurt een eigen vraag. Tien seconden: snel en goed is 3 punten. De laatste ronde telt dubbel.")) +
      g(T("A game left half-way", "Een spel dat halverwege stopt"), T("A reload or the phone’s back doesn’t end a game with friends, the duel or a Timeline run: open it again, or tap its card under Today, and carry on. A question that was open counts as too late. It waits a day.", "Herladen of de terugknop van je telefoon beëindigt een spel met vrienden, het duel of een run op de Tijdlijn niet: open het opnieuw, of tik op de kaart onder Vandaag, en speel verder. Een vraag die openstond, telt als te laat. Het wacht een dag.")) +
      g("XP", T("Every game gives XP and has trophies of its own: the matches, the Quiz, Checkout, both dailies, the Road to the Palace, Top 10s, the Timeline, Netherlands v England and the games with friends. You never lose any, and every game stays open.", "Elk spel geeft XP en heeft eigen bekers: de matches, de Quiz, Checkout, allebei de dagspellen, Op weg naar het Paleis, de Top 10’s, de Tijdlijn, Nederland – Engeland en de spellen met vrienden. Je raakt nooit iets kwijt, en elk spel blijft open.")) + "</div>");
  }
  document.addEventListener("click", e => {
    const t = e.target && e.target.closest ? e.target : null; if(!t) return;
    if(t.closest(".d-menu")) menu();
    else if(t.closest(".toball")) toBall(e);
    else if(t.closest(".d-rules")){ const w = t.closest(".d-rules").parentNode.nextElementSibling; openSheet(T("How to play", "Hoe speel je"), '<div class="d-rules-txt">' + (w ? w.innerHTML : "") + "</div>"); }
  });

  const seed = () => { const d = new Date(); return d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate(); };
  /* "Break of the day": a clearance, the same for everyone today: a few reds left, the colours
     on their spots. Returns { balls (positions), order (ids to pot), total } */
  function breakOfDay(){
    const P = D.phys, rnd = D.cue.rng(seed() * 7 + 3), reds = 1 + Math.floor(rnd() * 4);
    const w = P.rack(0), balls = w.balls.filter(b => b.id !== "cue");
    for(let k = 0; k < reds; k++){
      for(let tries = 0; tries < 200; tries++){
        const x = 120 + rnd() * (P.W - 240), y = 200 + rnd() * (P.BAULK - 400);
        if(balls.every(b => Math.hypot(b.x - x, b.y - y) > 4 * P.R)){ balls.push({ id: "r" + k, x, y, on: true }); break; }
      }
    }
    const cue = { id: "cue", x: P.CX - 60 + rnd() * 120, y: P.BAULK + 120, on: true };
    const order = []; for(let k = 0; k < reds; k++) order.push("r" + k, "black");
    order.push(...P.COLOURS);
    return { balls: [cue].concat(balls), order, total: reds * 8 + 27, reds };
  }
  function greet(){
    const h = new Date().getHours();
    return h < 6 ? T("Still up", "Nog wakker") : h < 12 ? T("Good morning", "Goedemorgen") : h < 18 ? T("Good afternoon", "Goedemiddag") : T("Good evening", "Goedenavond");
  }

  const ICON = {
    quiz: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7.5A3.5 3.5 0 0 1 9.5 4h13A3.5 3.5 0 0 1 26 7.5v10a3.5 3.5 0 0 1-3.5 3.5H15l-6 5v-5h0.5A3.5 3.5 0 0 1 6 17.5z"/><path d="M13.2 10.2a3 3 0 1 1 4.1 2.8c-.8.4-1.3 1-1.3 1.8v.4"/><circle cx="16" cy="18" r=".6" fill="currentColor"/></svg>',
    match: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="19" r="9"/><circle cx="13" cy="19" r="4.5"/><circle cx="13" cy="19" r=".8" fill="currentColor"/><path d="M13 19 26 6"/><path d="M22 5.5 26 6l.5 4"/><path d="M23.5 4 28 3.5 27.5 8"/></svg>',
    co: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="22" height="24" rx="4"/><path d="M10 10h12"/><circle cx="11" cy="16" r=".9" fill="currentColor"/><circle cx="16" cy="16" r=".9" fill="currentColor"/><circle cx="21" cy="16" r=".9" fill="currentColor"/><circle cx="11" cy="21" r=".9" fill="currentColor"/><circle cx="16" cy="21" r=".9" fill="currentColor"/><path d="M19.5 21h3"/></svg>',
    frame: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="7"/><circle cx="17.6" cy="17.6" r="1.6" fill="currentColor" stroke="none"/><path d="M3 5l10.5 10.5"/><path d="M12 14l2 2"/></svg>',
    squiz: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7.5A3.5 3.5 0 0 1 9.5 4h13A3.5 3.5 0 0 1 26 7.5v10a3.5 3.5 0 0 1-3.5 3.5H15l-6 5v-5h0.5A3.5 3.5 0 0 1 6 17.5z"/><circle cx="16" cy="12.5" r="4.2"/><circle cx="14.8" cy="11.3" r="1" fill="currentColor" stroke="none"/></svg>',
    poule: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h6v6H4M4 20h6v6H4M10 9h4v14h-4M14 16h5"/><path d="M19 11h9v10h-9z"/><path d="M23.5 14v4"/></svg>',
    palace: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M11 28h10M16 22v6M10 5h12v7a6 6 0 0 1-12 0z"/><path d="M10 8H6.5v2a4.5 4.5 0 0 0 4.5 4.5M22 8h3.5v2a4.5 4.5 0 0 1-4.5 4.5"/></svg>',
    multi: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="8.5" cy="12" r="3"/><circle cx="23.5" cy="12" r="3"/><circle cx="16" cy="9.5" r="3.4"/><path d="M3 24.5a5.5 5.5 0 0 1 8.6-4.5M29 24.5a5.5 5.5 0 0 0-8.6-4.5M9.5 26.5a6.5 6.5 0 0 1 13 0"/></svg>',
    killer: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="16" r="10.5"/><circle cx="16" cy="16" r="5"/><path d="M16 2.5v6M16 23.5v6M2.5 16h6M23.5 16h6"/><circle cx="16" cy="16" r="1" fill="currentColor"/></svg>',
    pub: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13l-1.5 20.2a2 2 0 0 1-2 1.8h-6a2 2 0 0 1-2-1.8z"/><path d="M8.6 12h11.8"/><path d="M21.2 10H24a3.2 3.2 0 0 1 0 6.4h-3.2"/><path d="M12 17.5v5"/></svg>',
    race: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="16" cy="18.5" r="9.5"/><path d="M16 18.5l4.2-4.2M12.5 4h7M16 4v5M24.5 9.5l2-2"/></svg>',
    quick: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 3 7 18h8l-2 11 12-16h-9z"/></svg>',
    dart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="14" r="7"/><circle cx="10" cy="14" r="3"/><path d="M10 14 21 3M18 2.5 21 3l.5 3"/></svg>',
    ball: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><circle cx="9.5" cy="9.5" r="1.8" fill="currentColor" stroke="none"/></svg>',
    both: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="8" cy="12" r="5.5"/><circle cx="8" cy="12" r="2"/><circle cx="17.5" cy="12" r="4.5"/><circle cx="16" cy="10.5" r="1.2" fill="currentColor" stroke="none"/></svg>',
    play: '<svg viewBox="0 0 16 16"><path d="M4 2.5v11l9.5-5.5z"/></svg>'
  };
  /* the best score on a mode card */
  function best(key, unit){
    const r = D.store.rec(D.store.me, key);
    return r && r.plays ? '<small class="mr">' + T("Best ", "Record ") + r.best + (unit || "") + "</small>" : '<small class="mr new">' + T("Not played yet", "Nog niet gespeeld") + "</small>";
  }
  /* a round 6 card's line: what you did (gold) or what it is (new) */
  const small = (t, fresh) => t ? '<small class="mr">' + esc(t) + "</small>" : '<small class="mr new">' + fresh + "</small>";
  /* a game on Home: BALL's photo card. The picture is a dark card with the board's glow until the photos are picked
     (.mi holds the game's line drawing over it), then the name, a line, the record and a white Play */
  const mode = (cls, href, icon, name, txt, rec) => '<a class="mode ' + cls + '" href="' + href + '"><span class="mi" data-photo="' + cls.replace("m-", "") + '" aria-hidden="true">' + icon + "</span><b>" + name + '</b><span class="md">' + txt + "</span>" + rec + '<i class="mgo">' + T("Play", "Spelen") + "</i></a>";

  /* ---------- first open: your name, asked once (BALL's is filled in when DART runs in its frame) ---------- */
  function hello(el){
    const ph = T("Your name", "Je naam");
    /* in BALL (v2) a guest's name goes to BALL too, so BALL and RACKET never ask again; BALL's user() is the word on the name
       there (a guest has none), so nothing is filled in from BALL's storage */
    const one = D.store.ballOne;
    el.innerHTML = '<header class="top">' + brand() + '</header><section class="welcome"><h1>' + T("What’s your name?", "Hoe heet je?") + '</h1><p class="tag">' + (one
      ? T("The caller says it when you’re up. BALL and its other sports use it too, so you’re asked once.", "De caller noemt je naam als je aan de beurt bent. BALL en zijn andere sporten gebruiken hem ook, dus je krijgt deze vraag één keer.")
      : T("The caller says it when you’re up. It stays on this phone, and you can change it on Me.", "De caller noemt je naam als je aan de beurt bent. Hij blijft op deze telefoon, en je past hem aan op Ik.")) + "</p></section>" +
      '<form class="hello"><input id="nm" maxlength="14" value="' + (one ? "" : esc(D.store.ballName)) + '" placeholder="' + ph + '" aria-label="' + ph + '" autocomplete="off" autocapitalize="words"><button class="go">Game on</button></form>';
    fx.stagger(el, ".welcome, .hello", 0);
    /* left empty it stays "Player": asked once, never again */
    el.querySelector(".hello").onsubmit = e => {
      e.preventDefault();
      const nm = el.querySelector("#nm").value.trim();
      D.store.rename(0, nm || T("Player", "Speler"));
      if(one && nm) D.ball.setName(nm);
      D.sfx.good(); fx.buzz(10); route();
    };
  }
  /* add a friend on this phone: a name field and a button (Me, and the setup of a match). done(index) once they're in */
  D.addForm = (box, ph, done) => {
    box.innerHTML = '<form class="addp"><input maxlength="14" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '" autocomplete="off" autocapitalize="words"><button>' + T("Add", "Toevoegen") + "</button></form>";
    const inp = box.querySelector("input");
    box.querySelector("form").onsubmit = e => {
      e.preventDefault();
      const i = D.store.addPlayer(inp.value);
      if(i === -2){ inp.value = ""; inp.placeholder = T("That’s you: another name", "Dat ben jij: een andere naam"); return inp.focus(); }
      if(i < 0) return inp.focus();
      D.sfx.good(); fx.buzz(10); done(i);
    };
  };

  /* ---------- Play: pick your sport (first open), then the room ---------- */
  function pickSport(el){
    el.innerHTML = D.top() + '<section class="welcome"><p class="hi">' + greet() + ", " + esc(D.store.name) + '</p><h1>' + T("Welcome to the bar.", "Welkom in de kroeg.") + '</h1><p class="tag">' + T("Two rooms: the oche for darts, the table for snooker. Which one is yours?", "Twee zalen: de oche voor darts, de tafel voor snooker. Welke is van jou?") + "</p></section>" +
      '<div class="sports">' +
        [["darts", ICON.dart, T("Darts", "Darts"), T("The oche: the 501 Match, checkouts and the darts quiz", "De oche: de 501 Match, uitgooien en de dartsquiz")],
         ["snooker", ICON.ball, T("Snooker", "Snooker"), T("The table: Frame and the snooker quiz", "De tafel: Frame en de snookerquiz")],
         ["both", ICON.both, T("Both", "Allebei"), T("Both rooms. You can walk across any time", "Allebei de zalen. Je loopt altijd even over")]]
          .map(([v, ic, n, d]) => '<button class="sport s-' + v + '" data-v="' + v + '"><i>' + ic + "</i><b>" + n + "</b><span>" + d + "</span></button>").join("") +
      '</div><p class="note">' + T("Remembered for ", "Onthouden voor ") + esc(D.store.name) + T(". Change it any time on Me.", ". Altijd aan te passen op Ik.") + "</p>";
    fx.stagger(el, ".welcome, .sports > button, .note", 0);
    el.querySelectorAll(".sports button").forEach(b => b.onclick = () => {
      D.store.setSport(b.dataset.v); D.sfx.good(); fx.buzz(10);
      D.go("#spelen-" + D.store.room);
    });
  }
  function spelen(el){
    if(!D.store.sport) return pickSport(el);
    const want = location.hash.split("-")[1];
    if(want === "oche" || want === "tafel") D.store.setRoom(want);
    const room = D.store.room;
    document.body.classList.toggle("room-tafel", room === "tafel");
    const doors = !D.SNOOKER ? "" : '<div class="rooms" role="tablist" aria-label="' + T("Rooms", "Zalen") + '">' +
      '<a href="#spelen-oche" class="room r-oche' + (room === "oche" ? " on" : "") + '" role="tab" aria-selected="' + (room === "oche") + '"><i>' + ICON.dart + "</i><span><b>" + T("The oche", "De oche") + "</b><small>Darts</small></span></a>" +
      '<a href="#spelen-tafel" class="room r-tafel' + (room === "tafel" ? " on" : "") + '" role="tab" aria-selected="' + (room === "tafel") + '"><i>' + ICON.ball + "</i><span><b>" + T("The table", "De tafel") + "</b><small>Snooker</small></span></a></div>";
    const poule = !D.POULE ? "" : '<a class="poule-card" href="#poule"><span class="mi">' + ICON.poule + "</span><b>" + T("World Championship predictor", "WK-poule") + "</b><span>" + T("Pick the winners, round by round", "Voorspel de winnaars, ronde na ronde") + "</span><i>›</i></a>";
    return room === "tafel" ? tafel(el, doors, poule) : oche(el, doors, poule);
  }
  /* THE WORLDS CARD (5 Dec 2026): the World Darts Championship is predicted in BALL's Call It, with leagues and push, not on
     one phone. From 4 Dec (as BALL's own card, since the one-app round) to 3 Jan, by the phone's date, Home shows a card under Today that opens it: in BALL's frame
     through the bridge (open("callit:darts")), on its own a link to BALL */
  const worldsOn = d => { d = d || new Date(); const m = d.getMonth() + 1, day = d.getDate(); return (m === 12 && day >= 4) || (m === 1 && day <= 3); };
  D.worlds = { on: worldsOn };
  function worlds(){
    if(!worldsOn()) return "";
    const inBall = D.EMBED && D.ball.has("open");
    if(D.EMBED && !inBall) return "";
    const tag = inBall ? "button" : "a";
    return "<" + tag + ' class="d-worlds" ' + (inBall ? 'type="button" data-open="callit:darts"' : 'href="https://ballquiz.app/" target="_blank" rel="noopener"') + '>' +
      '<span class="dw-mi" aria-hidden="true">' + ICON.poule + '</span><span class="dw-t"><span class="lbl">' + T("World Championship · Call It", "WK darts · Call It") + "</span>" +
      "<b>" + T("Pick the winners", "Voorspel de winnaars") + "</b><small>" + T("In BALL, against your leagues. Till 3 Jan.", "In BALL, tegen je competities. Tot 3 jan.") + "</small></span><i>›</i></" + tag + ">";
  }
  document.addEventListener("click", e => {
    const a = e.target && e.target.closest ? e.target.closest("[data-open]") : null;
    if(!a) return;
    e.preventDefault(); e.stopPropagation();
    D.ball.event("worlds_card", { where: "home" });
    D.ball.open(a.dataset.open);
  }, true);
  /* a match left behind (match.js keeps it through a reload): a card under Today to carry on */
  function resume(){
    const s = D.match.live && D.match.live();
    if(!s) return "";
    const [a, b] = s.pl, o = s.pref.vs === "cpu" && D.hand.opp(s.pref.opp), nm = x => x.cpu && o ? T(o.nick[0], o.nick[1]) : x.name;
    return '<a class="d-worlds d-resume" href="' + (s.game === "quick" ? "#match-quick" : "#match") + '"><span class="dw-mi" aria-hidden="true">' + ICON.match + '</span><span class="dw-t"><span class="lbl">' + T("Your match is waiting", "Je match wacht op je") + "</span>" +
      "<b>" + esc(nm(a)) + " " + a.legs + "–" + b.legs + " " + esc(nm(b)) + "</b><small>Leg " + s.leg + " · " + s.pref.start + " · " + T("carry on where you were", "speel verder waar je was") + "</small></span><i>›</i></a>";
  }
  /* round 7: a game with friends, the duel or a Timeline go left behind by a reload: a card each under Today to carry on */
  function kept(){
    const ic = { multi: ICON.multi, killer: ICON.killer, pub: ICON.pub, each: D.lists.ICON, nleng: D.nleng.ICON, timeline: D.timeline.ICON, tlday: D.timeline.ICON };
    return D.friends.liveList().map(([g, x]) => { const m = D.friends.LIVE_GAMES[g];
      return '<a class="d-worlds d-resume d-kept" data-g="' + g + '" href="' + m.href + '"><span class="dw-mi" aria-hidden="true">' + ic[g] + '</span><span class="dw-t"><span class="lbl">' + T("Your game is waiting", "Je spel wacht op je") + "</span>" +
        "<b>" + esc(m.n()) + "</b><small>" + (Array.isArray(x.line) ? esc(T(x.line[0], x.line[1])) : T("carry on where you were", "speel verder waar je was")) + "</small></span><i>›</i></a>"; }).join("");
  }
  function oche(el, doors, poule){
    const q = D.match.quick(), pc = D.palace.cardText();
    /* Home, BALL's: the greeting and the title, Checkout of the day as the featured card (Today), then the games in a rail */
    el.innerHTML = D.top() + doors +
      '<section class="d-hi"><p class="hs-meta">' + greet() + ", " + esc(D.store.name) + '</p><h1 class="hs-title">Game on.</h1></section>' +
      /* TODAY (round 3): the two dailies, the throw of the day and Guess the darter, then a match left behind and the Worlds */
      '<h2 class="hs-h2 d-today">' + T("Today", "Vandaag") + "</h2>" +
      '<div class="d-two">' + D.daily.card() + D.guess.card() + "</div>" + resume() + D.palace.resumeCard(ICON.palace) + kept() + worlds() +
      '<h2 class="hs-h2 d-games">' + T("Games", "Spellen") + "</h2>" +
      '<div class="modes">' +
        mode("m-quick", "#match-quick", ICON.quick, T("Quick match", "Snelle match"), q.text, '<small class="mr">' + (q.first ? T("Start here", "Begin hier") : T("Your last settings", "Je laatste keuze")) + "</small>") +
        /* ROAD TO THE PALACE (round 4): the run to a title, next to the Quick match */
        mode("m-palace", "#palace", ICON.palace, T("Road to the Palace", "Op weg naar het Paleis"), pc.t, '<small class="mr' + (pc.s ? "" : " new") + '">' + (pc.s || T("Not played yet", "Nog niet gespeeld")) + "</small>") +
        mode("m-quiz", "#quiz", ICON.quiz, "Quiz", T("Ten questions, the faster you answer the more you score. Can you hit 180?", "Tien vragen, snel antwoorden is meer punten. Haal je de 180?"), best("quiz")) +
        mode("m-match", "#match", ICON.match, "501 Match", T("A real leg. A right answer gives a steady hand, a wrong one pulls into the 1.", "Een echte leg. Goed antwoord is een vaste hand, fout trekt naar de 1."), best("m501", T(" avg", " gem."))) +
        mode("m-co", "#checkout", ICON.co, "Checkout", T("Check out the score on a double. Ten in a row or against the clock.", "Gooi de score uit, op een dubbel. Tien stuks of tegen de klok."), best("co10")) +
        /* MORE ENGINES (round 6): Top 10s, the Timeline, Netherlands v England */
        mode("m-lists", "#lists", D.lists.ICON, T("Top 10s", "Top 10’s"), T("Name everyone on a list: every world champion, nine-darters on TV, the majors’ winners.", "Noem iedereen op een lijst: alle wereldkampioenen, negendarters op tv, de winnaars van de grote toernooien."), small(D.lists.cardText(), T("31 lists", "31 lijsten"))) +
        mode("m-timeline", "#timeline", D.timeline.ICON, T("Timeline", "Tijdlijn"), T("Put darts history in order, from the board’s numbers to last season.", "Zet de dartsgeschiedenis op volgorde, van de getallen op het bord tot vorig seizoen."), small(D.timeline.cardText(), T("Today’s ten", "De tien van vandaag"))) +
        mode("m-nleng", "#nleng", D.nleng.ICON, T("Netherlands v England", "Nederland – Engeland"), T("A shoot-out of questions about your own country’s darts. Against the computer or a friend.", "Een penaltyserie met vragen over het darts van je eigen land. Tegen de computer of een vriend."), small(D.nleng.cardText(), T("Pick a side", "Kies een kant"))) +
      "</div>" +
      /* WITH FRIENDS (round 5): the games for a group round one phone */
      '<h2 class="hs-h2 d-friends">' + T("With friends", "Met vrienden") + "</h2>" +
      '<div class="modes fr-modes">' +
        mode("m-multi", "#multi", ICON.multi, T("Match for 3–4", "Match voor 3–4"), T("One leg for three or four. Pass the phone, a question every visit.", "Eén leg met drie of vier man. Geef de telefoon door, elke beurt een vraag."), '<small class="mr">' + T("3 or 4 players", "3 of 4 spelers") + "</small>") +
        mode("m-killer", "#killer", ICON.killer, "Killer", T("A number each, three lives. Hit your double, then take theirs.", "Ieder een getal, drie levens. Raak je dubbel en pak die van de rest."), '<small class="mr">' + T("3 to 6 players", "3 tot 6 spelers") + "</small>") +
        mode("m-pub", "#pub", ICON.pub, T("Pub quiz", "Kroegquiz"), T("Rounds of darts questions for a table of friends. The phone goes round.", "Rondes dartsvragen voor een tafel vol vrienden. De telefoon gaat rond."), '<small class="mr">' + T("2 to 8 teams", "2 tot 8 teams") + "</small>") +
        mode("m-each", "#lists-each", D.lists.ICON, T("One name each", "Om de beurt een naam"), T("A Top 10s list for the table: a name each in turn. Miss and you’re out.", "Een Top 10-lijst voor de tafel: om de beurt een naam. Mis en je ligt eruit."), '<small class="mr">' + T("2 to 6 players", "2 tot 6 spelers") + "</small>") +
        mode("m-race", "#checkout-race", ICON.race, T("Checkout race", "Checkout-race"), T("The same ten scores for two of you. Who checks out more?", "Dezelfde tien scores voor jullie tweeën. Wie gooit er meer uit?"), '<small class="mr">' + T("2 players", "2 spelers") + "</small>") +
      "</div>" +
      poule;
    fx.stagger(el.querySelector(".modes"), null, 3);
    fx.stagger(el.querySelector(".fr-modes"), null, 3);
    fx.stagger(el, ".rooms, .d-today, .cod, .gd-card, .d-worlds, .poule-card", 1);
    /* Guess the darter's card shows its tiles once the players are in (a small file, loaded once) */
    if(!D.guess.data) D.guess.load().then(() => { const c = el.querySelector(".gd-card"); if(c && c.isConnected) c.outerHTML = D.guess.card(); }).catch(() => {});
  }
  function tafel(el, doors, poule){
    const bd = breakOfDay(), TB = D.table, P = D.phys;
    const hb = Math.max((D.store.rec(D.store.me, "frame6hb") || {}).best || 0, (D.store.rec(D.store.me, "frame15hb") || {}).best || 0);
    el.innerHTML = D.top() + doors +
      '<section class="hero hero-t"><div class="lampshade" aria-hidden="true"><i></i></div><div class="hero-table">' + TB.svg({ cls: "spin-t", balls: P.rack(15).balls, mini: true }) + "</div>" +
      '<p class="hi">' + greet() + ", " + esc(D.store.name) + '</p><h1>' + T("Frame on.", "Frame on.") + '</h1><p class="tag">' + T("The table. Chalk your cue.", "De tafel. Krijt je keu.") + "</p></section>" +
      '<div class="modes">' +
        mode("m-frame", "#frame", ICON.frame, "Frame", T("A frame of snooker. Every shot starts with a question: right is a steady cue, wrong a miscue risk.", "Een frame snooker. Elke stoot begint met een vraag: goed is een vaste keu, fout kans op een miscue."),
          hb ? '<small class="mr">' + T("High break ", "Hoogste break ") + hb + "</small>" : '<small class="mr new">' + T("Not played yet", "Nog niet gespeeld") + "</small>") +
        mode("m-squiz", "#squiz", ICON.squiz, T("Snooker quiz", "Snookerquiz"), T("Ten questions. Every right answer pots a red and a colour: quick is the black.", "Tien vragen. Elk goed antwoord pot een rode en een kleur: snel is de zwarte."), best("squiz")) +
      "</div>" +
      '<button class="cod bod" id="bod"><span class="bod-table">' + TB.svg({ cls: "bod-svg", balls: bd.balls, mini: true, lamp: false }) + '</span><span class="cod-txt"><span class="lbl">' + T("Break of the day", "Break van de dag") + "</span>" +
        '<span class="cod-r bod-r" hidden>' + bd.order.map((id, i) => '<em style="--i:' + i + '">' + TB.chip(id) + "</em>").join("") + '</span><span class="cod-t">' + T(bd.reds + (bd.reds === 1 ? " red" : " reds") + " left. Tap to clear the table", bd.reds + (bd.reds === 1 ? " rode" : " rode") + " over. Tik om de tafel leeg te spelen") + '</span></span><b class="chalk">' + bd.total + "</b></button>" +
      poule;
    fx.stagger(el.querySelector(".modes"), null, 3);
    fx.stagger(el, ".rooms, .bod, .poule-card", 1);
    const timers = [];
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    /* tap: the balls go down one by one, the break counts up to the clearance */
    el.querySelector("#bod").onclick = e => {
      const b = e.currentTarget; if(b.classList.contains("open")) return;
      b.classList.add("open"); b.querySelector(".bod-r").hidden = false; b.querySelector(".cod-t").hidden = true;
      const sv = b.querySelector(".bod-svg"), num = b.querySelector(".chalk");
      let brk = 0; num.textContent = 0;
      bd.order.forEach((id, i) => later(() => {
        const g = sv.querySelector('.bl[data-id="' + id + '"]');
        if(id === "black" && i < bd.order.length - 1){ if(g){ g.classList.remove("down"); void g.getBoundingClientRect(); g.classList.add("down"); } }
        else if(g) g.classList.add("down", "gone");
        D.sfx.pot(); fx.buzz(6);
        const from = brk; brk += D.rules.value(id);
        fx.count(num, brk, { from, dur: 240 }); fx.bump(num);
        if(i === bd.order.length - 1) later(() => {
          num.classList.add("out"); fx.bump(num); fx.sparks(num, ["#ffd2bd", "#f2f2f2", "#ff6a26"]); D.sfx.clap(0.8);
          b.querySelector(".cod-txt").insertAdjacentHTML("beforeend", '<span class="cod-gs">' + T("Clearance!", "Tafel leeg!") + "</span>");
        }, 520);
      }, fx.calm() ? 0 : i * 300 + 120));
    };
    return () => timers.forEach(clearTimeout);
  }

  /* a player's DART level on Scores. In BALL (v2) the level is BALL's, so DART's shows as its title only (short: the rivals) */
  const lvTxt = (i, short) => { const lv = D.progress.info(i); return D.ball.v2 ? esc(lv.title) : short ? T("LV ", "LV ") + lv.lv : T("LV ", "LV ") + lv.lv + " · " + esc(lv.title); };
  /* head-to-head cards between the friends on this phone (from the match log) */
  function rivals(sport){
    const P = D.store.players, out = [];
    for(let a = 0; a < P.length; a++) for(let b = a + 1; b < P.length; b++){
      let list, wins, foot;
      if(sport === "snooker"){
        list = D.progress.snooker(a).log.filter(e => e.o === "p" + b);
      } else list = D.progress.h2h(a, b).list;
      wins = list.filter(e => e.w).length;
      const n = list.length, last = list[n - 1], score = e => sport === "snooker" ? e.f : e.l;
      const side = (i, w, lead) => '<span class="pg-rv-p' + (lead ? " lead" : "") + '">' + D.av(i) + "<b>" + esc(P[i]) + '</b><small>' + lvTxt(i, true) + '</small><em data-count="' + w + '">' + w + "</em></span>";
      if(!n) foot = sport === "snooker" ? T("No frame yet. Pick “A friend” in Frame.", "Nog geen frame. Kies “Een vriend” in Frame.") : T("No match yet. Pick “A friend” in the 501 Match.", "Nog geen match. Kies “Een vriend” in de 501 Match.");
      else {
        const lw = last.w ? a : b, sc = score(last);
        let k = 0; for(let j = n - 1; j >= 0 && !!list[j].w === !!last.w; j--) k++;
        foot = esc(P[lw]) + T(" won the last one ", " won de laatste met ") + (last.w ? sc[0] + "–" + sc[1] : sc[1] + "–" + sc[0]) + " · " + D.progress.ago(last.t) +
          (k >= 2 ? "<br><b>" + esc(P[lw]) + T(" has won " + k + " in a row", " won er " + k + " op rij") + "</b>" : "");
      }
      const form = list.slice(-5).map(e => '<i class="p' + ((e.w ? a : b) % 3) + '" title="' + esc(P[e.w ? a : b]) + '"></i>').join("");
      /* MLS's stat bar from the centre: each player's wins out of the two, in their own colour */
      const bar = '<div class="d-cbar" aria-hidden="true"><i class="p' + (a % 3) + '" style="--w:' + (n ? wins / n : 0).toFixed(3) + '"></i><i class="p' + (b % 3) + '" style="--w:' + (n ? (n - wins) / n : 0).toFixed(3) + '"></i></div>';
      out.push('<a class="pg-riv d-riv" href="#stats-' + a + "-" + sport + '"><div class="pg-rv-top">' + side(a, wins, wins > n - wins) + '<span class="pg-rv-vs">v</span>' + side(b, n - wins, n - wins > wins) + "</div>" + bar +
        (form ? '<div class="pg-form"><span>' + T("Form", "Vorm") + "</span>" + form + "</div>" : "") + '<p class="pg-rv-f">' + foot + "</p></a>");
    }
    return out.join("");
  }

  /* Scores: a standings table per room (BALL's stdHTML look), the room you're in first. One row per player on this phone,
     in the order they were added (no rank: the columns measure different things); your row lit, the best figure in a
     column white and bold. The name stays put while the figures scroll sideways on a narrow phone */
  function stand(el){
    const P = D.store.players, me = D.store.me, room = D.store.room, many = P.length > 1;
    const board = (title, cols, note) => {
      const top = k => Math.max(0, ...P.map((p, i) => val(i, k)));
      const head = '<div class="std-row std-hd" aria-hidden="true"><span class="std-pin"></span>' + cols.map(c => '<span class="std-v">' + c[1] + "</span>").join("") + "</div>";
      const rows = P.map((p, i) => {
        const lv = D.progress.info(i);
        return '<a class="std-row' + (i === me ? " me" : "") + '" href="#stats-' + i + '"><span class="std-pin">' + D.av(i) + '<span class="std-nm"><b class="std-t">' + esc(p) + '</b><small class="std-sub">' + lvTxt(i) + "</small></span></span>" +
          cols.map(([k, l]) => { const v = val(i, k); return '<span class="std-v' + (v && many && v === top(k) ? " top1" : "") + '" aria-label="' + esc(l) + '">' + (v ? '<span data-count="' + v + '"' + (v % 1 ? ' data-dec="1"' : "") + ">" + v + "</span>" : "–") + "</span>"; }).join("") + "</a>";
      }).join("");
      return '<h2 class="sub-h">' + title + '</h2><div class="std" style="--cols:' + cols.length + '"><div class="std-scroll"><div class="std-in">' + head + rows + '</div></div></div><p class="note">' + note + "</p>";
    };
    const val = (i, k) => k === "fhb" ? Math.max((D.store.rec(i, "frame6hb") || {}).best || 0, (D.store.rec(i, "frame15hb") || {}).best || 0) : ((D.store.rec(i, k) || {}).best || 0);
    const darts = board(T("The oche · darts", "De oche · darts"), [["m501", T("501 avg", "501 gem.")], ["quiz", "Quiz"], ["co10", "Checkout"], ["coklok", T("Clock", "Klok")]],
      T("501 avg: your best three-dart average in a match (at least nine darts). Quiz: max 1800 (ten times 180). Checkout: ten scores, max 30. Clock: as many points as you get in 60 seconds.",
        "501 gem.: je beste driepijlsgemiddelde in een match (minstens negen pijlen). Quiz: max 1800 (tien keer 180). Checkout: tien stuks, max 30. Klok: zoveel punten als je haalt in 60 seconden."));
    const snooker = board(T("The table · snooker", "De tafel · snooker"), [["fhb", T("High break", "Hoogste break")], ["squiz", "Quiz"], ["squizbrk", T("Quiz break", "Quizbreak")]],
      T("High break: your best break in Frame. Quiz: max 80 (ten reds and blacks). Quiz break: the most points in a row.", "Hoogste break: je beste break in Frame. Quiz: max 80 (tien keer rood-zwart). Quizbreak: de meeste punten op rij."));
    const sport = room === "tafel" ? "snooker" : "darts";
    const decks = D.qs.decks(sport);
    const mine = decks.map(d => { const r = D.store.rec(me, (sport === "snooker" ? "squiz:" : "quiz:") + d); return '<div><span>' + D.qs.name(d) + "</span><b" + (r ? ' data-count="' + r.best + '">' + r.best : ">–") + '</b><i style="--p:' + (r ? Math.min(1, r.best / (sport === "snooker" ? 80 : 1800)).toFixed(3) : 0) + '"></i></div>'; }).join("");
    el.innerHTML = D.top(T("Scores", "Stand")) +
      '<p class="lead">' + (many ? T('Best scores on this phone. Pick who is playing on <a href="#ik">Me</a>.', 'Beste scores op deze telefoon. Kies op <a href="#ik">Ik</a> wie er speelt.') : T("Your best scores on this phone.", "Je beste scores op deze telefoon.")) + '</p>' +
      (!D.SNOOKER ? darts : sport === "snooker" ? snooker + darts : darts + snooker) +
      (many ? '<h2 class="sub-h">' + T("Rivals", "Rivalen") + (sport === "snooker" ? " · snooker" : " · darts") + '</h2><div class="pg-rivals">' + rivals(sport) + "</div>" : "") +
      '<a class="pg-statlink" href="#stats-' + me + "-" + sport + '"><span>' + T("Stats, trophies and more", "Statistieken, bekers en meer") + "</span><i>›</i></a>" +
      (decks.length ? '<h2 class="sub-h">' + esc(D.store.name) + T(", quiz by topic", ", quiz per onderwerp") + '</h2><div class="decks-best">' + mine + "</div>" : "");
    fx.stagger(el, ".std, .note, .sub-h, .pg-riv, .pg-statlink", 1);
    fx.stagger(el.querySelector(".decks-best"), null, 6);
    fx.counts(el, { delay: 250 });
    if(!decks.length) D.qs.load().then(() => { if(location.hash.slice(1).split("-")[0] === "stand"){ el.classList.add("still"); stand(el); } }).catch(() => {});
  }

  /* BALL's level for Me, in BALL (v2) and for player 0 only (BALL's player; a friend on this phone keeps DART's own) */
  const ballLv = () => D.store.me === 0 && D.ball.v2 ? D.ball.lv() : null;
  /* Me's XP line: each game's XP, the most first; before any, what gives XP */
  function gxLine(){
    const g = D.progress.byGame(D.store.me), lv = D.progress.info(D.store.me), bl = ballLv();
    return '<p class="pg-gx">' + (g.length ? g.map(([n, v]) => "<span>" + esc(n) + " <b>" + v + "</b></span>").join("") : "<span>" + T("Every game gives XP: the matches, the Quiz, Checkout, the dailies, the Road to the Palace, the games with friends.", "Elk spel geeft XP: de matches, de Quiz, Checkout, de dagspellen, Op weg naar het Paleis, de spellen met vrienden.") + "</span>") +
      (bl ? (bl.next > bl.cur ? '<span class="pg-gx-n">' + T("BALL level " + (bl.n + 1) + " in " + (bl.next - bl.cur) + " XP", "BALL-level " + (bl.n + 1) + " over " + (bl.next - bl.cur) + " XP") + "</span>" : "") :
        lv.next ? '<span class="pg-gx-n">' + T("Level " + (lv.lv + 1) + " in " + (lv.next - lv.xp) + " XP", "Level " + (lv.lv + 1) + " over " + (lv.next - lv.xp) + " XP") + "</span>" : "") + "</p>";
  }
  /* round 7: Me's records of the games that keep their own (Top 10s, the Timeline, the duel, the games with friends), the
     played ones, a row each; the whole set is on Stats */
  function recRows(){
    const r = D.progress.records(D.store.me).filter(x => x.on);
    return r.length ? '<h2 class="sub-h">' + T("Your records", "Jouw records") + '</h2><div class="pg-myrecs">' + r.map(x => '<a href="#stats-' + D.store.me + '"><span><b>' + esc(x.n) + "</b><small>" + esc(x.s) + "</small></span><em>" + esc(x.v) + "</em></a>").join("") + "</div>" : "";
  }
  function ik(el){
    const P = D.store.players, lang = D.store.lang, sp = D.store.sport, many = P.length > 1;
    const lv = D.progress.info(D.store.me), bl = ballLv(), one = D.store.ballOne, bn = D.store.ballUserName;
    /* in BALL (v2): BALL's level, with DART's level name as a title under it */
    const card = bl
      ? '<a class="pg-mecard d-balllv" href="#stats-' + D.store.me + '"><span class="pg-lv"><small>LV</small><b>' + bl.n + '</b></span><span class="pg-who"><b>' + esc(bl.title || "BALL") + '</b><small class="pg-dt">' + esc(lv.title) + " · " + T("darts", "darts") + '</small><span class="pg-bar"><i style="width:' + (Math.max(0, Math.min(1, +bl.pct || 0)) * 100).toFixed(1) + '%"></i></span><small>' + T("BALL level", "BALL-level") + " · " + (bl.next > 0 ? bl.cur + "/" + bl.next + " XP · " : "") + T("stats and trophies", "statistieken en bekers") + '</small></span><i class="pg-go">›</i></a>'
      : '<a class="pg-mecard" href="#stats-' + D.store.me + '"><span class="pg-lv"><small>LV</small><b>' + lv.lv + '</b></span><span class="pg-who"><b>' + esc(lv.title) + '</b><span class="pg-bar"><i style="width:' + (lv.frac * 100).toFixed(1) + '%"></i></span><small>' + lv.xp + " XP · " + T("stats and trophies", "statistieken en bekers") + '</small></span><i class="pg-go">›</i></a>';
    /* player 0's name is BALL's in BALL (changed in BALL); a guest's can still be typed here (and goes to BALL) */
    const nameRow = (p, i) => i === 0 && one && bn
      ? '<label class="d-bname">' + D.av(0) + '<span><b>' + esc(bn) + "</b><small>" + T("Your name in BALL", "Je naam in BALL") + "</small></span></label>"
      : '<label>' + D.av(i) + '<input data-i="' + i + '" value="' + esc(p) + '" maxlength="14" aria-label="' + T("Name player ", "Naam speler ") + (i + 1) + '"></label>';
    /* sound and vibration: DART's own switch on its own; in BALL they are BALL's switches, and the caller is a darts setting */
    const ballSound = one && D.ball.me() ? !!D.ball.me().sound : false;
    const sound = one
      ? '<div class="d-ballset"><p>' + (ballSound ? T("Sound and vibration follow BALL’s settings.", "Geluid en trillen volgen de instellingen van BALL.") : T("BALL’s sound is off, so DART is quiet too. Turn it on in BALL’s settings to hear the darts and the caller.", "Het geluid van BALL staat uit, dus DART is ook stil. Zet het aan in de instellingen van BALL om de pijlen en de caller te horen.")) +
        '</p><button type="button" class="d-ballsetb" id="bset">' + T("BALL settings", "Instellingen van BALL") + "</button></div>"
      : '<label class="toggle"><input type="checkbox" id="snd"' + (D.store.sound ? " checked" : "") + '><span>' + T("Sound and caller", "Geluid en caller") + '</span></label>';
    el.innerHTML = D.top(T("Me", "Ik")) + card +
      /* round 4: where the XP came from, a line under the level (every game gives XP now) */
      gxLine() + recRows() +
      (!many ? "" : '<h2 class="sub-h">' + T("Who’s playing?", "Wie speelt er?") + '</h2><div class="players">' +
      P.map((p, i) => '<button data-i="' + i + '"' + (i === D.store.me ? ' class="on"' : "") + ">" + D.av(i) + "<b>" + esc(p) + "</b><span>" + (i === D.store.me ? T("playing", "speelt") : T("pick", "kies")) + "</span></button>").join("") +
      "</div>") + (!D.SNOOKER ? "" : '<h2 class="sub-h">' + T("Your game", "Jouw spel") + '</h2><div class="chips sp3" id="sport">' +
        [["darts", "Darts"], ["snooker", "Snooker"], ["both", T("Both", "Allebei")]].map(([v, n]) => '<button data-v="' + v + '"' + (sp === v ? ' class="on"' : "") + ">" + n + "</button>").join("") + "</div>") +
      (D.store.langFromBall ? "" : '<h2 class="sub-h">' + T("Language", "Taal") + '</h2><div class="chips seg' + (lang === "nl" ? " r" : "") + '" id="lang"><button data-v="en"' + (lang === "en" ? ' class="on"' : "") + '>English</button><button data-v="nl"' + (lang === "nl" ? ' class="on"' : "") + '>Nederlands</button></div>') +
      '<h2 class="sub-h">' + (many ? T("Names", "Namen") : T("Your name", "Je naam")) + '</h2><div class="names">' +
      P.map(nameRow).join("") +
      '</div>' + (P.length < D.store.MAX ? '<div id="addp"></div>' : "") + '<h2 class="sub-h">' + T("Settings", "Instellingen") + '</h2><div class="hs-rows d-set">' + sound +
      '<label class="toggle"><input type="checkbox" id="vc"' + (D.store.voice ? " checked" : "") + '><span>' + T("The caller speaks out loud", "De caller spreekt hardop") + '</span></label>' +
      '<button class="pg-test" id="ctest"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.5" y="1.5" width="5" height="8.5" rx="2.5"/><path d="M3 7.5a5 5 0 0 0 10 0M8 12.5V15"/></svg>' + T("Test the caller", "Test de caller") + '<small>' + T("English, like on TV", "Engels, zoals op tv") + "</small></button></div>" +
      '<p class="note dim">DART</p>';
    fx.stagger(el, ".pg-mecard, .pg-myrecs, .players > button, .sub-h, #sport, #lang, .names, .d-set", 1);
    const again = () => { ik(el); el.querySelectorAll(".rise").forEach(x => x.classList.remove("rise")); };
    const add = el.querySelector("#addp");
    if(add) D.addForm(add, many ? T("Add another player", "Nog een speler toevoegen") : T("Add a friend", "Voeg een vriend toe"), again);
    el.querySelectorAll(".players button").forEach(b => b.onclick = () => { D.store.setMe(+b.dataset.i); D.sfx.thud(); fx.buzz(10); again(); });
    el.querySelectorAll("#sport button").forEach(b => b.onclick = () => { D.store.setSport(b.dataset.v); D.sfx.tick(); again(); });
    el.querySelectorAll("#lang button").forEach(b => b.onclick = () => {
      if(b.dataset.v === D.store.lang) return;
      D.store.setLang(b.dataset.v); D.sfx.tick(); el.querySelector("#lang").classList.toggle("r", b.dataset.v === "nl");
      setTimeout(() => { labels(); again(); }, fx.calm() ? 0 : 260);
    });
    el.querySelectorAll(".names input").forEach(inp => inp.onchange = () => {
      D.store.rename(+inp.dataset.i, inp.value);
      /* a guest in BALL naming player 0 here: BALL gets it too */
      if(+inp.dataset.i === 0 && one && !D.store.ballUserName && inp.value.trim()) D.ball.setName(inp.value.trim());
      again();
    });
    const snd = el.querySelector("#snd");
    if(snd) snd.onchange = e => { D.store.setSound(e.target.checked); if(e.target.checked){ D.sfx.good(); fx.buzz(10); } else D.caller.stop(); };
    const bset = el.querySelector("#bset");
    if(bset) bset.onclick = () => { D.ball.event("ball_settings", { from: "me" }); D.ball.open("settings"); };
    /* the voice needs the sound on: asking for it turns both on (DART's own switch; in BALL it waits for BALL's) */
    const voiceOn = () => {
      if(snd && !D.store.sound){ D.store.setSound(true); snd.checked = true; }
      D.store.setVoice(true); el.querySelector("#vc").checked = true; D.caller.unlock();
    };
    el.querySelector("#vc").onchange = e => { if(e.target.checked){ voiceOn(); D.caller.line("Game on!", { pri: 2, rate: 0.9, pitch: 0.88 }); } else { D.store.setVoice(false); D.caller.stop(); } };
    el.querySelector("#ctest").onclick = () => {
      voiceOn();
      D.sfx.unlock(); D.caller.test(); fx.buzz(10);
    };
  }

  /* the tab bar's words and the page language. Five, BALL's: Home · Scores · [Play] · Stats · Me */
  function labels(){
    const L = { spelen: T("Home", "Home"), stand: T("Scores", "Stand"), stats: "Stats", ik: T("Me", "Ik") };
    tabs.querySelectorAll("a").forEach(a => { const s = a.querySelector("span"); if(s) s.textContent = L[a.dataset.tab]; });
    const pn = tabs.querySelector('[data-tab="play"]'); if(pn) pn.setAttribute("aria-label", T("Play", "Spelen"));
    document.documentElement.lang = D.store.lang;
  }
  /* the raised Play: Checkout of the day until today's go is in, then a Quick match. Stats opens on whoever is playing */
  /* the open tab's line slides to the tab you open (one line for the bar, instead of one under each tab); the bar's tabs
     aren't all one width (the raised Play), so it goes to the middle of the open tab as measured */
  const tabLineEl = tabs.querySelector(".tab-line");
  function tabLine(){
    if(!tabLineEl) return;
    const on = tabs.querySelector(".hs-tab.on");
    tabs.classList.toggle("no-line", !on);
    if(!on || !on.offsetWidth) return;
    tabs.style.setProperty("--x", (on.offsetLeft + on.offsetWidth / 2) + "px");
    if(!tabs.classList.contains("line-ready")) requestAnimationFrame(() => tabs.classList.add("line-ready"));
  }
  window.addEventListener("resize", () => { tabs.classList.remove("line-ready"); tabLine(); });
  function tabLinks(){
    const pn = tabs.querySelector('[data-tab="play"]'), st = tabs.querySelector('[data-tab="stats"]');
    if(pn) pn.setAttribute("href", D.daily.done() ? "#match-quick" : "#daily");
    if(st) st.setAttribute("href", "#stats-" + D.store.me);
  }

  const arg = () => location.hash.split("-");
  /* #stats alone (BALL's route, bridge v2) is player 0's, BALL's player; #stats-N whoever N is */
  const SCREENS = { spelen, stand, ik, stats: el => D.progress.page(el, arg()[1] == null || arg()[1] === "" ? 0 : arg()[1], arg()[2]), quiz: el => D.quiz(el, "darts"), squiz: el => D.quiz(el, "snooker"),
    checkout: el => D.checkout(el, arg()[1]), match: el => D.match(el, arg()[1]), frame: el => D.frame(el), poule: el => D.poule(el, arg()[1]) };
  if(!D.SNOOKER){ delete SCREENS.squiz; delete SCREENS.frame; }
  if(!D.POULE) delete SCREENS.poule;
  const DEPTH = { spelen: 0, stand: 1, ik: 2, stats: 2.5, quiz: 3, squiz: 3, checkout: 3, match: 3, frame: 3, poule: 3 };
  const GAMES = { quiz: "oche", checkout: "oche", match: "oche", squiz: "tafel", frame: "tafel" };
  SCREENS.daily = el => D.daily.screen(el); DEPTH.daily = 3; GAMES.daily = "oche";
  SCREENS.guess = el => D.guess.screen(el); DEPTH.guess = 3; GAMES.guess = "oche";
  SCREENS.palace = el => D.palace.screen(el); DEPTH.palace = 3; GAMES.palace = "oche";
  /* with friends (round 5) */
  SCREENS.multi = el => D.multi(el); DEPTH.multi = 3; GAMES.multi = "oche";
  SCREENS.killer = el => D.killer(el); DEPTH.killer = 3; GAMES.killer = "oche";
  SCREENS.pub = el => D.pub(el); DEPTH.pub = 3; GAMES.pub = "oche";
  /* more engines (round 6) */
  SCREENS.lists = el => D.lists(el); DEPTH.lists = 3; GAMES.lists = "oche";
  SCREENS.timeline = el => D.timeline(el); DEPTH.timeline = 3; GAMES.timeline = "oche";
  SCREENS.nleng = el => D.nleng(el); DEPTH.nleng = 3; GAMES.nleng = "oche";
  /* BALL's routes (bridge v2): #home is Home */
  const ALIAS = { home: "spelen" };
  let cleanup = null, last = null;
  function route(){
    /* BALL's routes (bridge v2) are BALL's player's: #daily and #guess opened by BALL while a friend has the phone go to player 0
       (#stats alone already is player 0's) */
    if(D.ball.v2 && location.hash !== mine && /^#(daily|guess)$/.test(location.hash) && D.store.me !== 0) D.store.setMe(0);
    mine = null;
    const raw = ALIAS[location.hash.slice(1).split("-")[0]] || location.hash.slice(1).split("-")[0] || "spelen", name = D.store.needsName ? "hello" : SCREENS[raw] ? raw : "spelen", fn = name === "hello" ? hello : SCREENS[name];
    if(cleanup){ try { cleanup(); } catch(e){} cleanup = null; }
    const game = !!GAMES[name] || name === "hello";
    document.body.classList.toggle("in-game", game);
    document.body.classList.toggle("in-frame", name === "frame");
    document.body.classList.toggle("in-match", name === "match");
    if(GAMES[name]) D.store.setRoom(GAMES[name]);
    document.body.classList.toggle("room-tafel", D.store.room === "tafel");
    document.body.classList.toggle("snooker-on", !!D.SNOOKER);
    /* the stats page has its own tab now, the poule lives under Home */
    const tab = name === "poule" ? "spelen" : name;
    tabs.querySelectorAll("a").forEach(a => { a.classList.toggle("on", a.dataset.tab === tab); if(a.dataset.tab === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    tabLinks();
    tabLine();
    closeSheet(true);
    const dir = last == null || last === name ? "n" : DEPTH[name] > DEPTH[last] ? "f" : DEPTH[name] < DEPTH[last] ? "b" : "n";
    app.className = "screen s-" + name;
    app.innerHTML = "";
    void app.offsetWidth;
    app.classList.add("enter-" + dir);
    last = name;
    cleanup = fn(app) || null;
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  /* BRIDGE V2: a guest in BALL who gave DART a name before BALL asked: BALL gets it, so nobody asks again. "Player" (a name
     left empty) is not a name */
  if(D.store.ballOne && !D.store.ballUserName && D.store.localName && !/^(player|speler)$/i.test(D.store.localName)) D.ball.setName(D.store.localName);
  labels();
  route();
  /* BALL fades its loader out once the first screen is painted (two frames: the styles are in and it is drawn) */
  requestAnimationFrame(() => requestAnimationFrame(() => D.ball.ready()));
  /* BALL changed the name, the language, the sound or the level: the tabs follow at once, and a screen that isn't a game is
     drawn again (a game in play keeps going; its next screen is in the new language) */
  const userKey = u => JSON.stringify(u ? [D.store.lang, D.store.ballUserName, !!u.sound, !!u.vibrate, u.level && u.level.xp, u.level && u.level.n] : null);
  let was = userKey(D.ball.me());
  D.ball.onUser(u => {
    if(!u) return;
    const now = userKey(u); if(now === was) return; was = now;
    labels();
    const raw = location.hash.slice(1).split("-")[0] || "spelen", nm = SCREENS[ALIAS[raw] || raw] ? ALIAS[raw] || raw : "spelen";
    if(last === "hello" || D.store.needsName) return route();
    if(GAMES[nm] || sheetEl) return;
    /* drawn again where it was, without the entrance */
    const y = window.scrollY;
    route();
    app.classList.add("still"); app.querySelectorAll(".rise").forEach(x => x.classList.remove("rise"));
    window.scrollTo(0, y);
  });
})(window.DART);

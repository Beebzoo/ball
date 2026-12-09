/* ONE APP (bridge v2, 6 Dec 2026): what DART does to feel like a part of BALL when it runs in a BALL whose user() says v: 2
   (D.ball.v2, ball.js). On its own, or in a BALL with the old bridge, nothing here runs and DART is as it was.
     - the way back: BALL's tile (its header's home button) at the left of every header and every game's title row, a button that opens BALL's home
       (open("home")). Put in by watching #app, so every screen and every game gets it without touching the games (and the
       throw, pinned by _tests/throw-pin.js, is not touched at all)
     - dart.summary: the player's best records for BALL's Me ("Your sports"), written on open and after a finished game,
       in DART's language: { v: 1, t, title, tiles: [{ label, value, sub }] }. Phone only, never synced
     - BALL's Jost: in BALL the font comes from BALL's own copy (one download for the whole app): a small script in
       index.html's head, as it has to run before anything is drawn */
(function(D){
  const T = (en, nl) => D.T(en, nl);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const BALL_ICON = "app/logo/ball-tile.svg";
  const ONE = D.one = {};

  /* ---------- the way back: the ball button ---------- */
  ONE.button = () => '<button type="button" class="d-toball" aria-label="' + esc(T("Back to BALL", "Terug naar BALL")) + '"><img src="' + BALL_ICON + '" alt="" draggable="false"></button>';
  const mk = () => { const t = document.createElement("template"); t.innerHTML = ONE.button(); return t.content.firstElementChild; };
  /* a header gets it first; a game's title row gets it before its chevron (the two in one cell, so the title stays in the
     middle), or in the row's empty left cell (the match's row, whose Leave is on the right) */
  ONE.place = root => {
    if(!root || !root.querySelectorAll) return;
    root.querySelectorAll("header.top, .g-top").forEach(row => {
      if(row.querySelector(".d-toball")) return;
      row.classList.add("d-hasball");
      if(row.tagName === "HEADER"){ row.insertBefore(mk(), row.firstChild); return; }
      const first = row.firstElementChild;
      if(first && first.tagName === "SPAN" && !first.textContent.trim() && !first.children.length){ first.classList.add("d-lead"); first.appendChild(mk()); return; }
      const lead = document.createElement("span"); lead.className = "d-lead";
      row.insertBefore(lead, first || null);
      lead.appendChild(mk());
      if(first) lead.appendChild(first);
    });
  };
  ONE.back = () => { D.ball.event("back_to_ball", { from: (location.hash.slice(1).split("-")[0] || "spelen") }); return D.ball.open("home"); };

  /* ---------- dart.summary ---------- */
  const SUMKEY = "dart.summary";
  ONE.summary = () => {
    const P = D.progress, i = 0;
    const p = P.data(i), inf = P.info(i), t = p.tot || {}, b = p.best || {};
    const q = D.store.rec(i, "quiz"), co = D.store.rec(i, "co10");
    let streak = 0; try { streak = Math.max(D.daily.bestStreak ? D.daily.bestStreak(i) || 0 : 0, D.daily.streak(i, D.daily.today()) || 0); } catch(e){}
    const dash = "–";
    const tiles = [
      { label: T("Matches", "Matches"), value: t.n ? String(t.n) : dash, sub: t.n ? t.w + T(" won", " gewonnen") : T("Not played yet", "Nog niet gespeeld") },
      { label: T("Best average", "Beste gemiddelde"), value: b.avg != null ? b.avg.toFixed(1) : dash, sub: T("three darts", "drie pijlen") },
      { label: T("High checkout", "Hoogste finish"), value: b.co ? String(b.co) : dash, sub: b.co ? T("on a double", "op een dubbel") : "" },
      { label: T("180s", "180's"), value: String(t.t180 || 0), sub: b.m180 ? T("best ", "record ") + b.m180 + T(" in a match", " in een match") : "" },
      q && q.plays || !(co && co.plays)
        ? { label: "Quiz", value: q && q.plays ? String(q.best) : dash, sub: q && q.plays ? T("best of 1800", "record van 1800") : T("Not played yet", "Nog niet gespeeld") }
        : { label: "Checkout", value: String(co.best), sub: T("best of 30", "record van 30") },
      { label: T("Daily streak", "Dagreeks"), value: String(streak), sub: streak === 1 ? T("day", "dag") : T("days", "dagen") }
    ];
    return { v: 1, t: Date.now(), title: inf.title, tiles };
  };
  let sumT = 0;
  ONE.writeSummary = () => {
    clearTimeout(sumT); sumT = 0;
    if(!D.ball.on) return null;
    let o = null;
    try { o = ONE.summary(); localStorage.setItem(SUMKEY, JSON.stringify(o)); } catch(e){ console.warn("dart.summary", e); }
    return o;
  };
  /* after a finished game: a moment later, so the game's records and XP are in */
  ONE.soon = () => { clearTimeout(sumT); sumT = setTimeout(ONE.writeSummary, 250); };

  /* ---------- start ---------- */
  if(!D.ball.v2) return;
  document.documentElement.classList.add("in-ball");
  const app = document.getElementById("app");
  if(app && typeof MutationObserver === "function"){
    ONE.place(app);
    new MutationObserver(() => ONE.place(app)).observe(app, { childList: true, subtree: true });
  }
  document.addEventListener("click", e => {
    const b = e.target && e.target.closest ? e.target.closest(".d-toball") : null;
    if(!b) return;
    e.preventDefault(); e.stopPropagation();
    ONE.back();
  }, true);
  D.ball.onLog = () => ONE.soon();
  /* the summary is in DART's language: a new language, a new summary */
  let lang = D.store.lang;
  D.ball.onUser(() => { if(D.store.lang !== lang){ lang = D.store.lang; ONE.writeSummary(); } });
  /* on open: once the data is in (a moment after the first screen) */
  setTimeout(ONE.writeSummary, 0);
})(window.DART);

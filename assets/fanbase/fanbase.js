/* BALL 4 · FANBASE BATTLE: the page (_plans/games-round.md, round 4). A public table of Club Expert passes, club against club.

   Fans of a club push it up by passing that club's Expert test. The numbers are the server's, every one: supabase/migrations/
   020_fanbase.sql keeps a total per club from the ball4-expert saves, and fanbase_table hands out totals only. Nothing here is
   counted on the phone and nothing is made up: an empty table says it's empty and offers the first pass. Loaded by index.html
   (fanNeed) on the first open, after expert.js, whose patches and rules it uses; the door, the last good copy and the shelf's
   line are in index.html, next to Club Expert's. A plain script with plain globals, like expert.js. Expert's rules stay Expert's.

   THE SHAPE
     - FAN is the page: scope (week | all), land (null or one of Club Expert's eight), state (wait | ok | soon | off), data (the
       last answer), copy (true when data is an old one because the server can't be reached) and at (when it was read).
     - fanRows, fanLine, fanPlace, fanShareText and fanReset are plain functions of the table, so _tests/fanbase-test.js can run them.
     - Level clubs share a place. The order among them is all-time passes, then fans, then the slug, and that's only an order.
     - ball4-fanbase (fanbaseCache in the door): {t, sig, d}, the last good answer, three minutes before a page open asks again. It
       stays on the phone (assets/sync/sync.js, SYNC_NEVER) and holds nothing of the player's. sig is how many passes this phone had
       when it was read: a new pass reads again, after sending it up, so a player who just passed sees it land.
     - The page is honest about all of its bad days. No function on the server yet: state soon, "The table opens soon". No server
       and no copy: state off. No server with a copy: the copy, labelled. None of them is an error, and none reaches the rest of the app.
     - Club Expert stops at the medal, so a fan has three passes to give a club, ever. What the card offers follows from that: today's
       test, or tomorrow's, or (the medal won) bringing in another fan. A guest plays the same tests; their passes wait on the
       phone and reach the table, dates and all, when the club is founded (the sync, then the server's trigger).

   THE FIX ROUND (Dec 2026, _plans/fix-club.md)
     - The page is Club Expert's Table tab now (expTabsHTML in expert.js): titled Club Expert, the Clubs tab beside it. The old way in
       (openFanbase, the home's card) still lands here; taking the card off the home is the next wave's.
     - Your club is yours to choose ("Change", then a tap on Club Expert's picker); it's kept as ball4-expert's fan field and starts
       as your favourite. Nothing is guessed any more from where you've passed most.
     - Your own passes and medals sit under your club, so the page has something true on it before there's a crowd.
     - Club names in the table, not three-letter codes; the unlabelled shirt wall is gone; an empty table says what to do.
     - A guest is told plainly that passes count once their club is founded, the medal included. */

const FAN_TTL = 180000, FAN_ASK_MS = 9000, FAN_FLUSH_MS = 4000;
const FAN_TITLE = "Fanbase Battle", FAN_MIN_FANS = 3;     // a passes-a-fan figure from one or two fans says nothing

let FAN = { scope: "week", land: null, state: "wait", data: null, copy: false, at: 0, busy: false };

/* ---------- the table ---------- */
const fanPlural = (n, one, many) => n + " " + (n === 1 ? one : many || one + "s");
/* the clubs the app knows with a pass in this view, most first. place is shared by level clubs, and joint says so */
function fanRows(clubs, scope, land){
  const key = scope === "all" ? "all" : "week";
  const rows = (clubs || []).map(c => { const r = bankClub(c.slug); return r ? { slug: c.slug, cc: r[2], n: +c[key] || 0, week: +c.week || 0, all: +c.all || 0, medals: +c.medals || 0, fans: +c.fans || 0 } : null; })
    .filter(c => c && c.n > 0 && (!land || c.cc === land))
    .sort((a, b) => b.n - a.n || b.all - a.all || b.fans - a.fans || (a.slug < b.slug ? -1 : 1));
  rows.forEach((r, i) => {
    r.place = i && rows[i - 1].n === r.n ? rows[i - 1].place : i + 1;
    r.joint = (i > 0 && rows[i - 1].n === r.n) || (i + 1 < rows.length && rows[i + 1].n === r.n);
  });
  return rows;
}
const fanPlaceWord = me => me.joint ? (me.place === 1 ? "joint top" : "joint " + ordinal(me.place)) : me.place === 1 ? "top" : ordinal(me.place);
/* "Ajax are 3rd. 4 passes behind PSV." */
function fanLine(rows, slug, scope){
  const name = expLook(slug).name, me = rows.find(r => r.slug === slug), when = scope === "all" ? "" : " this week";
  if(!rows.length) return (scope === "all" ? "Nobody has passed yet. " : "Nobody has passed this week. ") + "One pass and " + name + " are top.";
  if(!me) return name + " aren’t on the board" + (scope === "all" ? " yet" : when) + ". One pass gets them on it.";
  const level = rows.filter(r => r.place === me.place && r.slug !== slug), above = rows.filter(r => r.place < me.place).pop();
  const gap = above ? fanPlural(above.n - me.n, "pass", "passes") + " behind " + expLook(above.slug).name : "";
  const who = level.length ? expLook(level[0].slug).name + (level.length > 1 ? " and " + fanPlural(level.length - 1, "other") : "") : "";
  if(me.place === 1){
    if(level.length) return name + " are joint top with " + who + ".";
    return rows.length > 1 ? name + " are top. " + fanPlural(me.n - rows[1].n, "pass", "passes") + " clear of " + expLook(rows[1].slug).name + "."
      : name + " are top, and nobody else is on the board.";
  }
  return level.length ? name + " are joint " + ordinal(me.place) + " with " + who + ". " + gap + "." : name + " are " + ordinal(me.place) + ". " + gap + ".";
}
/* the line to send: "BALL · Fanbase Battle: Ajax are 3rd this week" */
function fanShareText(rows, slug, scope){
  const name = expLook(slug).name, me = rows.find(r => r.slug === slug), when = scope === "all" ? " of all time" : " this week";
  return "BALL · " + FAN_TITLE + ": " + name + (me ? " are " + fanPlaceWord(me) + when : " need a pass" + when) + "\nballquiz.app";
}
/* when the week turns over: Monday 00:00 UTC, the day after the server's Sunday */
function fanReset(now){
  const t = now || Date.now(), end = Date.parse(fanbaseWeek(t) + "T00:00:00Z") + 7 * 864e5, h = Math.ceil((end - t) / 36e5), d = Math.floor((end - t) / 864e5);
  return "Resets Monday 00:00 UTC, " + (d >= 2 ? "in " + d + " days" : h >= 2 ? "in " + h + " hours" : "within the hour");
}

/* ---------- reading it ---------- */
/* how many passes this phone holds: a new one means the table we have is behind it */
function fanSig(){ let n = 0; try{ for(const c of Object.values(expertStore().clubs || {})) n += Object.keys((c && c.days) || {}).length; }catch(e){} return n; }
const fanMissing = r => { const e = (r && r.error) || {}; return (r && r.status === 404) || e.code === "PGRST202" || e.code === "42883" || /could not find the function|does not exist/i.test(String(e.message || "")); };
const fanLimit = (p, ms) => Promise.race([p, new Promise((ok, no) => setTimeout(() => no(new Error("slow")), ms))]);
/* a pass just made is on its way up (the sync waits up to 30 seconds): send it now, so the table about to be read has it */
async function fanFlush(){ try{ if(typeof syncRun === "function" && typeof syncPush === "function") await fanLimit(syncRun(() => syncPush()), FAN_FLUSH_MS); }catch(e){} }
function fanTake(d, sig){
  FAN.data = d; FAN.copy = false; FAN.state = "ok"; FAN.at = Date.now();
  try{ localStorage.setItem(FAN_KEY, JSON.stringify({ t: FAN.at, sig, d })); }catch(e){}
}
async function fanLoad(force){
  if(FAN.busy) return;
  const C = fanbaseCache(), sig = fanSig(), before = FAN.state + (FAN.copy ? "c" : "") + JSON.stringify(FAN.data);
  if(C && (!FAN.data || C.t > FAN.at)){ FAN.data = C.d; FAN.at = C.t; FAN.state = "ok"; }
  if(!force && C && Date.now() - C.t < FAN_TTL && C.sig === sig && C.d.week === fanbaseWeek()){ FAN.copy = false; return; }
  if(!FAN.data) FAN.state = "wait";
  FAN.busy = true;
  let r = null;
  try{
    if(C && C.sig !== sig) await fanFlush();
    const c = sbClient();
    if(c) r = await fanLimit(c.rpc("fanbase_table", {}), FAN_ASK_MS);
  }catch(e){ r = null; }
  FAN.busy = false;
  if(r && !r.error && r.data && r.data.ok && Array.isArray(r.data.clubs)) fanTake(r.data, sig);
  else if(fanMissing(r)){ FAN.state = "soon"; FAN.data = null; FAN.copy = false; }
  else if(FAN.data){ FAN.state = "ok"; FAN.copy = true; }
  else FAN.state = "off";
  if(FAN_VIEW && before !== FAN.state + (FAN.copy ? "c" : "") + JSON.stringify(FAN.data)) render();
}

/* ---------- your club ---------- */
/* the club you chose for the table (ball4-expert's fan, set on Club Expert's picker), else your favourite when it's at the bar.
   Nothing guessed: a phone with passes and no club asks which one is yours */
function fanClub(){
  try{ const f = expertStore().fan, r = f && bankClub(f); if(r && clubExpertReady(r)) return f; }catch(e){}
  return expFav();
}
const fanGuest = () => { try{ return fycTrial(); }catch(e){ return false; } };
function fanGuestHTML(){
  if(!fanGuest()) return "";
  const n = fanSig();
  return '<div class="fanguest"><p>Passes count for the table once you’ve founded your club.' + (n ? " Your " + (n === 1 ? "pass is" : n + " passes are") + " safe on this phone until then." : "") + '</p>' + b4Btn("Found your club", "openFyc()", "quiet") + '</div>';
}
/* YOUR PASSES: what this phone has given, this week and all time, and the medals; true before there's a crowd. The week is the
   server's (Monday, UTC), read as a day key */
function fanYours(){
  const s = expertStore(), from = +String(fanbaseWeek()).replace(/-/g, ""), out = { week: 0, all: 0, medals: 0, clubs: [] };
  for(const k of Object.keys(s.clubs || {})){
    if(!bankClub(k)) continue;
    const c = expClubOf(s, k), d = expDaysOf(c);
    if(!d.length) continue;
    out.all += d.length; out.week += d.filter(x => x >= from).length;
    if(expWon(c)) out.medals++;
    out.clubs.push({ slug: k, n: d.length, last: d[d.length - 1], won: expWon(c) });
  }
  out.clubs.sort((a, b) => b.last - a.last || b.n - a.n);
  return out;
}
function fanYoursHTML(){
  const Y = fanYours();
  if(!Y.all) return "";
  const tile = (n, w) => '<span><b>' + n + '</b>' + w + '</span>';
  return '<section class="fanyou"><div class="b6hdr fanh">Your passes</div>' +
    '<div class="cxrules fanyoun">' + tile(Y.week, "this week") + tile(Y.all, "all time") + tile(Y.medals, Y.medals === 1 ? "medal" : "medals") + '</div>' +
    '<div class="fanyoul">' + Y.clubs.slice(0, 6).map(c => '<button onclick="fanTest(\'' + c.slug + '\')" aria-label="' + esc(expLook(c.slug).name + ", " + (c.won ? "Expert medal" : fanPlural(c.n, "pass", "passes"))) + '">' +
      expPatch(c.slug, 30) + '<b>' + esc(expLook(c.slug).name) + '</b>' + (c.won ? '<small>Medal</small>' : expPips(expClubOf(expertStore(), c.slug))) + '</button>').join("") + '</div>' +
    (fanGuest() ? '<p class="fansay">They’re on this phone. They go on the table when you found your club.</p>' : "") + '</section>';
}
/* what you can do for your club today: Club Expert's own state, since a test can't be taken twice in a day or after the medal */
function fanDoHTML(slug){
  const name = expLook(slug).name, st = expState(expClubOf(expertStore(), slug), dayKey());
  if(st === "open") return b4Btn("Pass a test for " + esc(name), "fanTest('" + slug + "')", "gold");
  /* a guest's passes wait on the phone: the medal's three aren't on the table until the club is founded */
  const say = st === "medal" ? (fanGuest() ? "You’ve got the medal. Your three passes go on the table when you found your club." : "You’ve got the medal, so all three of your passes are in. Now it takes another fan.")
    : "You’ve passed for " + esc(name) + " today. Your next one opens tomorrow.";
  return '<p class="fansay">' + say + '</p>' + b4Btn("Bring another fan", "fanShare()", "gold") + b4Btn("Pass for another club", "fanTest()", "dark");
}
function fanMineHTML(rows){
  const slug = fanClub();
  if(!slug) return '<div class="fanme"><div class="fanmeh"><div class="fanmen"><small>Your club</small><b>Pick one</b></div></div><p class="fanline">Every pass pushes a club up this table. Which one’s yours?</p>' + b4Btn("Pick your club", "fanChoose()", "gold") + '</div>';
  const me = rows.find(r => r.slug === slug), L = expLook(slug);
  /* your club lights its card (look/mls): its glow from the top corner, clubColours' answer for it */
  let glow = ""; try{ glow = clubColours(L).glow || ""; }catch(e){}
  return '<div class="fanme"' + (glow ? ' style="--eg:' + glow + '"' : "") + '><div class="fanmeh">' + expPatch(slug, 46) + '<div class="fanmen"><small>Your club <button class="fanchg" onclick="fanChoose()" aria-label="Change your club">Change</button></small><b>' + esc(L.name) + '</b></div>' +
    (me ? '<div class="fanmep"><b>' + (me.place === 1 ? "Top" : ordinal(me.place)) + '</b><small>' + (me.joint ? "joint" : FAN.scope === "all" ? "all time" : "this week") + '</small></div>' : "") + '</div>' +
    '<p class="fanline">' + esc(fanLine(rows, slug, FAN.scope)) + '</p>' + fanDoHTML(slug) +
    (me && expState(expClubOf(expertStore(), slug), dayKey()) === "open" ? b4Btn("Share where they stand", "fanShare()", "quiet") : "") + '</div>';
}

/* ---------- the page ---------- */
function fanSegHTML(){
  return '<div class="lgseg lgseg2 fanseg" role="group" aria-label="Which table">' + [["week", "This week"], ["all", "All time"]].map(t =>
    '<button aria-pressed="' + (FAN.scope === t[0]) + '" onclick="fanScope(\'' + t[0] + '\')">' + t[1] + '</button>').join("") + '</div>';
}
function fanLandsHTML(){
  const chip = (k, label, art) => '<button class="tapchip" aria-pressed="' + (FAN.land === k) + '" onclick="fanLand(' + (k ? "'" + k + "'" : "null") + ')">' + (art || "") + '<span>' + esc(label) + '</span></button>';
  return '<div class="fanlands" role="group" aria-label="Filter by league">' + chip(null, "All") + EXP_LANDS.map(([k, name]) => chip(k, name, compBadge(CLUB_LEAGUE[k], 22))).join("") + '</div>';
}
/* look/mls round 3: the table is MLS's standings (stdHTML in index.html). The place ("=" for a shared one), the club's
   patch, its name with its medals and, on All time, how far its fans go, then Passes and Fans. The two figures
   always fit, so your club's row stays in sight (it sticks to the top and the foot of the screen as the table
   goes past). The leader in MLS's slate. A row takes the Club Expert test */
function fanRowHTML(r, mine, scope){
  const name = expLook(r.slug).name, medals = r.medals ? fanPlural(r.medals, "medal") : "", each = scope === "all" && r.fans >= FAN_MIN_FANS ? (r.all / r.fans).toFixed(1) + " a fan" : "";
  /* the fix round: the club's name, not its three letters (GAE, RKC): 112 clubs of codes read like a cipher */
  return { pos: r.n ? r.place : null, tie: !!(r.n && r.joint), crest: expPatch(r.slug, 36), name: esc(name), code: "", sub: [medals, each].filter(Boolean).join(" · "), me: !!mine,
    zone: r.n && r.place === 1 ? "lead" : "", cls: "fan-row", go: "fanTest('" + r.slug + "')",
    say: name + ", " + (r.n ? "place " + r.place + ", " + fanPlural(r.n, "pass", "passes") : "no passes yet") + ", " + fanPlural(r.fans, "fan") + (medals ? ", " + medals : "") + (each ? ", " + each : "") + ". Play its test",
    vals: { n: r.n, fans: r.fans } };
}
function fanTableHTML(rows, scope){
  const slug = fanClub(), landOk = slug && (!FAN.land || bankClub(slug)[2] === FAN.land), off = landOk && rows.length && !rows.some(r => r.slug === slug);
  const T = rows.map(r => fanRowHTML(r, r.slug === slug, scope));
  /* the fun round: your club's climb since you last looked at this table, this visit (fanClimb), as the standings' arrow */
  const was = fanWas(rows), mi = rows.findIndex(r => r.slug === slug);
  if(was && mi >= 0 && was[slug] != null && was[slug] !== mi) T[mi].move = was[slug] - mi;
  if(off) T.push(fanRowHTML({ slug, n: 0, fans: fanZeroFans(slug), medals: 0, all: 0 }, true, scope));
  return stdHTML({ label: "Clubs by Club Expert passes", cls: "fantable", head: "Club", nameW: 150, fit: true, stick: true,
    zones: { lead: { label: "Top of the table", c: "lead", s: 1 } },
    cols: [{ k: "n", h: "Passes", b: true, w: 70, a: "passes" }, { k: "fans", h: "Fans", w: 52, a: "fans" }], rows: T });
}
/* your club's row when it has no pass in this view: its fans are still its fans (this week's empty, all time isn't) */
function fanZeroFans(slug){ const c = ((FAN.data && FAN.data.clubs) || []).find(x => x.slug === slug); return c ? +c.fans || 0 : 0; }
/* the fix round: the wall of 112 unlabelled shirts is gone (the audit: it was all an empty table had). An empty table says what to do */
/* the fun round: warmer, and the first step is a button (your club's test, or pick one), not a line to go and find it */
function fanEmptyHTML(){
  const scope = FAN.scope, land = FAN.land && EXP_LANDS.find(l => l[0] === FAN.land)[1], slug = fanClub(), name = slug ? expLook(slug).name : "";
  const go = slug ? b4Btn("Pass a test for " + esc(name), "fanTest('" + slug + "')", "gold") : b4Btn("Pick your club", "fanChoose()", "gold");
  if(land) return '<div class="fanempty"><b>' + esc(land) + '’s table is waiting for its first pass.</b><span>One Club Expert test passed puts its club straight to the top' + (scope === "all" ? "." : " for the week.") + '</span></div>' + go;
  return '<div class="fanempty"><b>' + (scope === "all" ? "The table is waiting for its first pass." : "A fresh week: every club starts level.") + '</b><span>' +
    (slug ? "Pass one Club Expert test for " + esc(name) + " and they go straight to the top. Ten questions about your club." : "Pick your club, pass one Club Expert test, and it goes straight to the top.") + '</span></div>' + go;
}
/* YOUR CLUB CLIMBS (the fun round): the table as it stood the last time you looked at it this visit, by scope and league; when
   your club's place has changed, every row slides from where it was (fxSlideRows, index.html) and your row lights */
const fanSeenKey = () => FAN.scope + ":" + (FAN.land || "");
const fanOrder = rows => { const o = {}; rows.forEach((r, i) => { o[r.slug] = i; }); return o; };
const fanSame = (a, b) => !!a && !!b && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => a[k] === b[k]);
/* the order to measure a move from: the last look's, or while this order stands (a redraw), the one before it */
function fanWas(rows){ const e = (FAN.seen || {})[fanSeenKey()]; if(!e) return null; return e.d === FAN.data ? e.was : e.now; }
function fanClimb(st){
  try{
    const D = FAN.data; if(!D || !st) return;
    const rows = FAN.land ? fanRows(D.clubs, FAN.scope, FAN.land) : fanRows(D.clubs, FAN.scope), slug = fanClub(), k = fanSeenKey(), now = fanOrder(rows);
    FAN.seen = FAN.seen || {};
    const e = FAN.seen[k];
    if(e && e.d === D) return;   // a redraw of the same read: as it was
    FAN.seen[k] = { now, was: e && !fanSame(e.now, now) ? e.now : null, d: D };
    const was = e && e.now;
    if(!was || !slug || was[slug] == null || now[slug] == null || was[slug] === now[slug]) return;
    const els = Array.from(st.querySelectorAll(".fantable .std-row.fan-row")).slice(0, rows.length);
    if(typeof fxSlideRows === "function") fxSlideRows(els, rows.map(r => r.slug), was, { delay: 150 });
    const me = els[now[slug]];
    if(me && typeof ptyGlow === "function") ptyGlow(me, 600);
  }catch(e){}
}
const fanHowHTML = () => '<div class="fanhow"><p><b>A pass</b> is a Club Expert test passed: one a club a day, three from each fan, because the third earns the medal.</p><p><b>A fan</b> is an account with at least one pass for that club. No names here, only totals.</p><p><b>Big clubs start ahead</b>, they have more fans. On All time, “a fan” shows how far a club’s fans go.</p></div>';
function fanCopyHTML(){
  if(!FAN.copy) return "";
  let at = ""; try{ at = new Date(FAN.at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }catch(e){}
  return '<p class="fancopy">Last good copy' + (at ? ", " + esc(at) : "") + '. It’ll bring itself up to date when you’re back online.</p>';
}
const fanBare = (title, sub) => '<div class="fanbare"><b>' + title + '</b><p>' + sub + '</p></div>' + (fanClub() ? b4Btn("Pass a test for " + esc(expLook(fanClub()).name), "fanTest('" + fanClub() + "')", "gold") : b4Btn("Pick your club", "fanChoose()", "gold")) + fanGuestHTML() + fanYoursHTML();
function fanRender(st){
  let body, ctx = "The table";
  if(FAN.state === "soon") body = fanBare("The table opens soon", "Clubs will meet here, ranked by their fans’ Club Expert passes. Every pass you make now will be on it from day one.");
  else if(FAN.state === "off") body = fanBare("The table needs a connection", "It lives on the server. Your passes are safe, and it’ll be here when you’re back online.");
  else if(!FAN.data) body = '<p class="fancopy">Reading the table…</p>';
  else {
    const all = fanRows(FAN.data.clubs, FAN.scope), rows = FAN.land ? fanRows(FAN.data.clubs, FAN.scope, FAN.land) : all;
    ctx = FAN.scope === "all" ? "All time" : "Week of " + fanWeekLabel(FAN.data.week);
    body = fanCopyHTML() + fanMineHTML(all) + fanGuestHTML() + fanSegHTML() +
      '<p class="fanreset">' + esc(FAN.scope === "all" ? "Every pass since Club Expert began" : FAN.data.week === fanbaseWeek() ? fanReset() : "A new week has started since this was read") + '</p>' + fanLandsHTML() +
      (rows.length ? fanTableHTML(rows, FAN.scope) : fanEmptyHTML()) + fanYoursHTML() + fanHowHTML();
  }
  /* Club Expert's Table tab: the game's title, its two tabs over the page */
  st.innerHTML = b4Page({ title: "Club Expert", ctx, back: "fanBack()", cls: "fanpage cxpage", rules: "fanbase", body: (typeof expTabsHTML === "function" ? expTabsHTML("table") : "") + body });
  expFill();
  fanChipInView();
  fanClimb(st);
  if(!CLUBID) setTimeout(() => { if(FAN_VIEW) render(); }, 600);
}
/* the leagues run off the side of a phone, and the page was just redrawn: the one you chose stays where you can see it */
function fanChipInView(){
  try{ const on = FAN.land && document.querySelector(".fanlands [aria-pressed='true']");
    if(on && on.parentNode) on.parentNode.scrollLeft = on.offsetLeft - (on.parentNode.clientWidth - on.offsetWidth) / 2; }catch(e){}
}
const fanWeekLabel = w => { try{ return new Date(w + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }); }catch(e){ return w; } };

/* ---------- getting about ---------- */
function fanOpened(){ fanLoad(); }
function fanScope(s){ audio(); try{ haptic("select"); }catch(e){} FAN.scope = s === "all" ? "all" : "week"; render(); }
function fanLand(k){ audio(); try{ haptic("select"); }catch(e){} FAN.land = k || null; render(); }
/* into a club's page on the Clubs side, or the Clubs tab with none. Back from a club's page comes back to this tab (expBack) */
function fanTest(slug){
  audio();
  expertSeen();
  FAN_VIEW = null; EXP_TAB = "table"; EXP_FOR = null; ME_VIEW = null; LOCKER_VIEW = null; closeSheet();
  if(!slug) return expTab("pick");
  EXP_VIEW = "club"; expPick(slug);
}
/* CHANGE YOUR CLUB: Club Expert's picker, asking which club is yours; the tap keeps it (expPick) and comes back here */
function fanChoose(){
  audio();
  FAN_VIEW = null; EXP_FOR = "fan"; EXP_FIND = ""; EXP_VIEW = "pick"; closeSheet(); render();
  try{ window.scrollTo(0, 0); }catch(e){}
}
/* back from the tab: out of Club Expert, the way the Clubs tab goes (expClose), or to the club the old result link came from */
function fanBack(){
  audio();
  const from = FAN_FROM, tab = EXP_TAB === "table";
  FAN_VIEW = null; FAN_FROM = null;
  if(from){ EXP_FROM = "home"; EXP_TAB = "pick"; EXP_VIEW = "pick"; return expPick(from); }
  if(tab) return expClose();
  render();
  try{ feelScrollBack("home"); }catch(e){}
}
function fanShare(){
  audio();
  try{ tlmEvent("share", { what: "fanbase" }); }catch(e){}
  const slug = fanClub();
  const text = slug ? fanShareText(fanRows((FAN.data || {}).clubs, FAN.scope), slug, FAN.scope) : "BALL · " + FAN_TITLE + "\nballquiz.app";
  try{ if(navigator.share) return navigator.share({ title: "BALL", text }).catch(() => {}); }catch(e){}
  try{ navigator.clipboard.writeText(text).then(() => toast("Copied. Send it on."), () => toast("Could not copy", true)); }catch(e){ toast("Could not copy", true); }
}

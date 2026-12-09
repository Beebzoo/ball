/* BALL 4: THE MATCH PAGE (_plans/match-centre.md §1.1).
 *
 * Phase 1, the preview from what the match centre already has (CL.mc, read from pl_fixtures): the scoreboard with
 * your call and a derby; the win chance from this season's goals (mc-stats.js, §3.4); each side's form; and this
 * season side by side, every figure with its rank in the league, the way PUCK compares two teams.
 * Phase 3 adds what 014 stores: the story line and head to head on the preview, your league's calls once it has
 * kicked off, and after full time the report (the goals and sendings off, the match's statistics, how your league
 * called it, the brave call). Each part only shows when its data is there: a server without 014 shows phase 1.
 * Loaded the first time a match is opened (clMatchPage in pl.js), with mc-stats.js and mc.css. */
const mcStats = () => window.MCStats;

/* THE DERBIES, by the feed's team keys sorted: the name the game goes by */
const MC_DERBIES = {
  "af:194|af:209": "De Klassieker", "af:194|af:197": "De Topper", "af:196|af:209": "Rotterdam derby", "af:209|af:426": "Rotterdam derby",
  "af:196|af:426": "Rotterdam derby", "af:202|af:210": "Derby of the North", "af:206|af:415": "Twente derby",
  "af:42|af:47": "North London derby", "af:33|af:50": "Manchester derby", "af:40|af:45": "Merseyside derby",
  "af:529|af:541": "El Clásico", "af:530|af:541": "Madrid derby", "af:536|af:543": "Seville derby", "af:529|af:540": "Barcelona derby",
  "af:489|af:505": "Milan derby", "af:487|af:497": "Rome derby", "af:496|af:503": "Turin derby", "af:496|af:505": "Derby d'Italia",
  "af:157|af:165": "Der Klassiker", "af:165|af:174": "Revierderby", "af:81|af:85": "Le Classique",
  "af:569|af:741": "Bruges derby", "af:554|af:733": "Belgian Clásico", "af:554|af:569": "De Topper" };
const mcPair = x => [clStr(x.h.key), clStr(x.a.key)].sort().join("|");
const mcDerby = (a, b) => MC_DERBIES[[clStr(a), clStr(b)].sort().join("|")] || "";
/* your call on this match, from any of your cards that has it (your own, so shown before kick-off too) */
function mcMyCall(fid){
  try{
    for(const id of Object.keys(CL.card || {})){
      if(!clF(id).some(f => String(f.id) === String(fid))) continue;
      const c = clMine(id).calls[fid];
      if(c) return c;
    }
  }catch(e){}
  return null;
}
const mcShortDate = ms => { const d = new Date(ms); return CL_DAYS[d.getDay()] + " " + d.getDate() + " " + CL_MONTHS[d.getMonth()]; };
const mcDay = d => { const t = new Date(clStr(d).slice(0, 10) + "T12:00:00Z"); return isNaN(t) ? "" : t.getUTCDate() + " " + CL_MONTHS[t.getUTCMonth()] + " " + t.getUTCFullYear(); };

/* 014's tables, a row at a time: undefined while it comes, null when there is none (or no 014 on the server yet).
   Asked once in a while, kept five minutes, like the match centre's own data */
function mcRow(key, table, col, val, cols){
  const C = CL.mcx || (CL.mcx = {}), c = C[key];
  if((!c || Date.now() - c.at > 5 * 60e3) && clOnce("mcx:" + key, c ? 60000 : 15000)){
    const keep = row => { C[key] = { at: Date.now(), row }; clRedraw(); };
    try{
      const sb = sbClient();
      if(sb && sb.from) Promise.resolve(sb.from(table).select(cols).eq(col, val))
        .then(r => keep(r && !r.error && Array.isArray(r.data) && r.data[0] ? r.data[0] : null), () => keep(null));
      else C[key] = { at: Date.now(), row: null };
    }catch(e){ C[key] = { at: Date.now(), row: null }; }
  }
  return c ? c.row : undefined;
}
const mcH2hRows = x => { const r = mcRow("h2h:" + mcPair(x), "pl_h2h", "pair", mcPair(x), "rows,fetched_at"); return r === undefined ? undefined : r && Array.isArray(r.rows) ? r.rows : null; };
/* the match's detail, every column there is: 014's events, statistics and line-ups, and 022's timeline, stats_more and
   info once the server has them (look/mls round 4). Every column (*) and not a list: naming 022's columns before 022
   has run would fail the whole read, and the page would lose what 014 has */
const mcDetail = x => mcRow("det:" + x.id, "pl_fixture_detail", "fixture_id", x.id, "*");

function mcMatchPage(v){
  const C = CL_COMPS.find(c => c.id === v.comp) || CL_COMPS[0], m = clMcNeed(C.id), M = mcStats();
  if(!m || !M) return b4Page({ title: "Match", ctx: CL.mcErr || "Loading…", back: "clBack()", cls: "clpage mcpage", body: CL.mcErr ? "" : '<div class="lgskel"></div>' });
  const x = m.rows.find(r => String(r.id) === String(v.fid));
  if(!x) return b4Page({ title: "Match", ctx: C.name, back: "clBack()", cls: "clpage mcpage",
    body: '<div class="lgempty"><b>This match isn\'t in the season any more</b><span>It may have moved to another round.</span></div>' });
  const H = clTeam(x.h), A = clTeam(x.a), cc = clPair(H, A), hc = cc[0].data, ac = cc[1].data;
  const done = clPlayed(x), live = x.st === "live" || x.st === "paused", off = /^(postponed|cancelled|suspended)$/.test(x.st);
  const figs = m.figs || (m.figs = M.figures(m.rows));
  /* the detail: after kick-off, and before it from two hours out (the line-ups come about an hour before). Further out
     there is nothing to ask for. undefined while it comes */
  const det = done || live || (!off && x.ko - Date.now() < 2 * 3600e3) ? mcDetail(x) : null, D = mcDet(det, x);
  /* look/mls: a side's colours are its club's (clubColours through clPair's clash rule, in b4Score), a grey for one nobody knows */
  const side = (T, t) => ({ name: T.name, short: T.code, flag: clPatchURL(t), club: T.own ? T : null });
  /* MLS's header: the ground on the line under the pill (022's info; b4Score puts what follows " · " there) */
  const label = done ? (x.st === "awarded" ? "Awarded" : "Full time") + (D.info.venue ? " · " + D.info.venue : "") : live ? "Kicked off" : off ? clStr(x.st).replace(/^./, s => s.toUpperCase())
    : mcShortDate(x.ko) + " · " + clTime(x.ko);
  const derby = mcDerby(x.h.key, x.a.key), call = mcMyCall(x.id);
  const tags = (derby ? '<span class="cl-tag gold">' + clE(derby) + '</span>' : "") + (call ? '<span class="cl-tag ghost">You called ' + call[0] + "–" + call[1] + '</span>' : "");
  /* a cup tie decided after 90 minutes: the 90 minutes are the score (what Call It judges), the rest is a note */
  const after = done && x.end && x.end !== "REG" ? (x.end === "PEN" ? "Penalties" : "After extra time") + (x.fin ? ": " + x.fin[0] + "–" + x.fin[1] : "") : "";
  const head = b4Score({ home: side(H, x.h), away: side(A, x.a), score: done ? [x.ft[0], x.ft[1]] : ["", ""], label }) +
    (after ? '<p class="mc-after">' + clE(after) + '</p>' : "") + (done ? mcScorersHTML(D, H, A) : "") +
    '<p class="mc-names"><button onclick="clClubGo(\'' + C.id + '\',\'' + clE(x.h.key) + '\')">' + clE(H.name) + '</button><i>v</i>' +
    '<button onclick="clClubGo(\'' + C.id + '\',\'' + clE(x.a.key) + '\')">' + clE(A.name) + '</button></p>' +
    (tags ? '<div class="mc-tags">' + tags + '</div>' : "") +
    (live ? '<p class="mc-note">Kicked off · the result after full time</p>' : "");
  /* THE TABS (look/mls round 4): MLS's Overview · Lineups · Stats, then BALL's own Form and Season. Play-by-play is
     Overview's key events (we have no videos); the league's calls are about this result, so they sit in Overview with
     the brave call. Before kick-off the first tab is the Preview; while it is played the page shows nothing that would
     give the score away (no events, no statistics, no goals on the pitch) */
  let parts;
  if(done){
    parts = [["ov", "Overview", mcBraveHTML(m, x, H, A) + mcEventsHTML(det, D, x, H, A, v) + mcCallsHTML(x, H, A, hc, ac, true) + mcSumStatsHTML(D, x, H, A) + mcInfoHTML(D, x, C)],
      ["lu", "Line-ups", mcLineupsHTML(det, D, x, H, A, v, true)], ["st", "Stats", mcStatsHTML(D, x, H, A)],
      ["form", "Form", mcFormHTML(m, x, H, A, !!v.fall)], ["season", "Season", mcSeasonHTML(figs, x, H, A)]];
  }else{
    const meet = mcH2hRows(x);
    parts = [["ov", live || off ? "Overview" : "Preview", (live || off ? "" : mcStoryHTML(m, x, H, A, meet, C) + mcChanceHTML(m.rows, x, H, A, hc, ac)) +
        (live ? mcCallsHTML(x, H, A, hc, ac, false) : "") + mcInfoHTML(D, x, C)],
      ["lu", "Line-ups", off ? "" : mcLineupsHTML(det, D, x, H, A, v, false)],
      ["form", "Form", mcFormHTML(m, x, H, A, !!v.fall)], ["h2h", "Head to head", mcH2hHTML(meet, x, H, A)], ["season", "Season", mcSeasonHTML(figs, x, H, A)]];
  }
  parts = parts.filter(p => p[2]);
  /* the open tab is the view's (v.mt), kept through every redraw; one that has gone (no line-ups on a postponed match) is the first */
  const on = parts.some(p => p[0] === v.mt) ? v.mt : parts[0][0];
  const mini = mcMiniHTML(x, H, A, done, live, cc);
  const body = head + mcTabsHTML(parts, mini, on) + parts.map(p => '<section class="mc-sec" id="mcs-' + p[0] + '" aria-label="' + clE(p[1]) + '"' +
    (p[0] === on || parts.length < 2 ? "" : " hidden") + '>' + p[2] + '</section>').join("");
  mcSpyOn();
  /* look/mls: MLS's header names the competition and the day over the match; where the match stands (Preview, Kicked
     off, Full time) is the pill's and the tabs' to say */
  return b4Page({ title: C.name, ctx: clRkLabel(clRk(x)) + (done || live ? " · " + mcShortDate(x.ko) : ""), back: "clBack()", cls: "clpage mcpage" + (C.name.length > 16 ? " cl-long" : ""), body });
}

/* MLS'S PINNED TABS (look/mls, phase 1B; research/mls-style.md §5.2-5.3): under the match header, the page's parts as
   underlined tabs that stay at the top as the page scrolls, with a compact bar of the match above them once the header
   has gone (MLS's sticky bar: back, the two badges, the score and its pill). Round 4: a tab shows its part and hides
   the others, the way MLS's do (they were one long page you jumped through); every part is drawn, so a tab changes
   on the spot, and a redraw keeps the open one (v.mt) */
function mcMiniHTML(x, H, A, done, live, cc){
  const pill = done ? "Full time" : live ? "Live" : clTime(x.ko);
  return '<div class="mc-mini" aria-hidden="true" style="--hc:' + cc[0].data + ';--ac:' + cc[1].data + '">' +
    '<button class="mc-miniback" onclick="clBack()" tabindex="-1" aria-label="Back">‹</button>' +
    '<span class="mc-mside">' + clPatch(x.h, 28) + (done ? '<b>' + x.ft[0] + '</b>' : "") + '</span>' +
    '<span class="mc-mpill' + (done ? "" : " time") + '">' + clE(pill) + '</span>' +
    '<span class="mc-mside a">' + (done ? '<b>' + x.ft[1] + '</b>' : "") + clPatch(x.a, 28) + '</span></div>';
}
function mcTabsHTML(parts, mini, on){
  if(parts.length < 2) return "";
  return '<div class="mc-sticky">' + mini + '<nav class="lgseg mc-tabs" aria-label="Match">' +
    parts.map(p => '<button aria-pressed="' + (p[0] === on) + '" aria-controls="mcs-' + p[0] + '" data-mcs="' + p[0] + '" onclick="mcTab(\'' + p[0] + '\')">' + clE(p[1]) + '</button>').join("") + '</nav></div>';
}
/* a tab: its part shows at once (a tap never waits for the motion), the others hide. Pinned under the bar, the page
   goes to the part's top, as MLS's does; the gold line slides by itself (the motion layer watches aria-pressed) and the
   part comes in from the side the tab is on. A page that isn't on screen (the tests) is drawn again */
function mcTab(id){
  try{ audio(); }catch(e){}
  const v = clV();
  v.mt = id;
  let sec = null, nav = null;
  try{ sec = document.getElementById("mcs-" + id); nav = sec && sec.parentNode ? sec.parentNode.querySelector(".mc-tabs") : null; }catch(e){}
  if(!sec || !nav || !nav.querySelectorAll){ render(); return; }
  const btns = Array.prototype.slice.call(nav.querySelectorAll("button"));
  const from = btns.findIndex(b => b.getAttribute("aria-pressed") === "true"), to = btns.findIndex(b => b.dataset.mcs === id);
  btns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.mcs === id)));
  Array.prototype.forEach.call(sec.parentNode.querySelectorAll(".mc-sec"), s => { s.hidden = s !== sec; });
  try{
    const bar = nav.parentNode, pin = parseFloat(getComputedStyle(bar).top) || 0;
    const top = Math.round(sec.getBoundingClientRect().top + window.scrollY - bar.offsetHeight - pin);
    if(window.scrollY > top + 1) window.scrollTo(0, top);
  }catch(e){}
  if(from === to || from < 0) return;
  try{
    if(typeof moOK === "function" && moOK() && sec.animate)
      sec.animate([{ opacity: 0, transform: "translateX(" + (to > from ? 14 : -14) + "px)" }, { opacity: 1, transform: "none" }],
        { duration: 240, easing: typeof moEase === "function" ? moEase() : "ease-out" });
  }catch(e){}
}
/* the old name, for anything that still jumps to a part */
const mcJump = id => mcTab(id);
/* the bar shows the match once the header is behind it (the motion layer's .mo-stuck does the showing now; this keeps
   the old class for anything that reads it). The tab no longer follows the scroll: a tab is a part, not a place */
function mcSpy(){
  try{
    const bar = document.querySelector(".mc-sticky");
    if(!bar) return;
    const head = document.querySelector(".mcpage .b4sb");
    bar.classList.toggle("stuck", !!head && head.getBoundingClientRect().bottom < 0 && bar.getBoundingClientRect().top <= 1);
  }catch(e){}
}
function mcSpyOn(){
  if(mcSpyOn.on || typeof window === "undefined" || !window.addEventListener) return;
  mcSpyOn.on = true;
  try{ window.addEventListener("scroll", mcSpy, { passive: true }); }catch(e){}
}

/* THE STORY LINE (§3.3): one true sentence, in Lora, under the names. Before kick-off only. The three European cups
   are the competitions here that are not leagues, so their lines say the name ("…in the Champions League this season") */
const MC_CUPS = { "fb.CL": "Champions League", "fb.EL": "Europa League", "fb.ECL": "Conference League" };
function mcStoryHTML(m, x, H, A, meet, C){
  const pos = {};
  (m.table || []).forEach(t => { if(t.p) pos[t.key] = t.pos; });
  const s = mcStats().story({ rows: m.rows, x, h2h: meet || null, hn: H.name, an: A.name, pos, teams: (m.table || []).filter(t => t.p).length,
    cup: (C && MC_CUPS[C.id]) || null });
  return s ? '<p class="mc-story">' + clE(s.t) + '</p>' : "";
}

/* THE WIN CHANCE (§3.4): a split bar in the two kits, "Based on this season's stats"; never odds, never a score */
function mcChanceHTML(rows, x, H, A, hc, ac){
  const c = mcStats().chance(rows, x.h.key, x.a.key, x);
  if(!c) return b4Sec("Win chance") + '<p class="mc-none">Not enough matches yet</p>';
  const seg = (n, bg, cls) => n ? '<span' + (cls ? ' class="' + cls + '"' : "") + ' style="flex:' + n + (bg ? ';background:' + bg + ';color:' + clInk(bg) : "") + '">' + (n >= 9 ? n + "%" : "") + '</span>' : "";
  return b4Sec("Win chance") +
    '<div class="cl-split mc-chance" role="img" aria-label="' + clE(H.name) + ' ' + c.h + '%, a draw ' + c.d + '%, ' + clE(A.name) + ' ' + c.a + '%">' +
      seg(c.h, hc) + seg(c.d, null, "d") + seg(c.a, ac) + '</div>' +
    '<div class="cl-splitlab"><span>' + clE(H.name) + '</span><span>Draw</span><span>' + clE(A.name) + '</span></div>' +
    '<p class="mc-fine">Based on this season\'s stats</p>';
}

/* FORM: the last five, newest on the right; the home side at home and the away side away, or everything */
function mcForm(all){ audio(); const v = clV(); v.fall = !!all; render(); }
function mcFormHTML(m, x, H, A, all){
  const pos = k => { const T = m.table.find(t => t.key === k); return T && T.p ? ordinal(T.pos) : ""; };
  const col = (t, T, venue) => {
    const f = mcStats().form(m.rows, t.key, all ? "all" : venue), p = pos(t.key);
    return '<div class="mc-fcol ' + venue + '"><b>' + clE(T.name) + '</b><small>' + (p ? p + " · " : "") + (all ? "all matches" : venue === "home" ? "at home" : "away") + '</small>' +
      (f.length ? clMcForm(f) : '<span class="mc-none">None yet</span>') + '</div>';
  };
  return b4Sec("Form") + '<div class="lgseg lgseg2 mc-fseg" role="group" aria-label="Form">' +
      '<button aria-pressed="' + !all + '" onclick="mcForm(false)">Home and away</button><button aria-pressed="' + all + '" onclick="mcForm(true)">All matches</button></div>' +
    '<div class="mc-form">' + col(x.h, H, "home") + col(x.a, A, "away") + '</div>';
}

/* HEAD TO HEAD (§1.1 item 5): the last five meetings, the newest first and lit, and what they add up to */
function mcH2hHTML(meet, x, H, A){
  if(!Array.isArray(meet)) return "";
  if(!meet.length) return b4Sec("Head to head") + '<p class="mc-none">No meetings in recent years</p>';
  const s = mcStats().h2hSummary(meet, x.h.key, x.a.key), pl = (n, w) => n + " " + w + (n === 1 ? "" : "s");
  const row = (r, i) => {
    const hn = clTeam({ key: r.h, name: r.hn }).name, an = clTeam({ key: r.a, name: r.an }).name, ft = r.ft || [], hw = ft[0] > ft[1], aw = ft[1] > ft[0];
    return '<div class="mc-meet' + (i ? "" : " last") + '"><span class="d">' + clE(mcDay(r.d)) + '<small>' + clE(r.comp || "") + '</small></span>' +
      '<span class="t"><span class="' + (hw ? "w" : "") + '">' + clE(hn) + '</span><i>' + ft[0] + '–' + ft[1] + '</i><span class="' + (aw ? "w" : "") + '">' + clE(an) + '</span>' +
      (r.end ? '<small>' + (r.end === "PEN" ? "on penalties" : "after extra time") + '</small>' : "") + '</span></div>';
  };
  return b4Sec("Head to head") + '<p class="mc-h2hsum"><b>' + clE(H.name) + '</b> ' + pl(s.a, "win") + ' · ' + pl(s.d, "draw") + ' · <b>' + clE(A.name) + '</b> ' + pl(s.b, "win") + '</p>' +
    '<div class="mc-meets">' + meet.slice(0, 5).map(row).join("") + '</div>';
}

/* THIS SEASON, side by side (PUCK's mirror): each bar grows out from the middle, the better side's in gold, and
   every figure carries its rank in the league */
function mcMirror(label, hv, av, o, i){
  const hi = Math.max(hv || 0, av || 0), good = o.low ? -1 : 1;
  const wd = v => v == null || !(hi > 0) ? 0 : Math.max(4, v / hi * 100);
  const best = hv == null || av == null || Math.abs(hv - av) < 1e-9 ? 0 : (hv - av) * good > 0 ? -1 : 1;
  const f = v => v == null ? "–" : (o.dp ? v.toFixed(o.dp) : String(Math.round(v))) + (o.suf || "");
  const rk = r => r ? '<em>' + ordinal(r) + '</em>' : "";
  return '<div class="mc-st" style="--i:' + i + '"><small>' + clE(label) + '</small>' +
    '<span class="v h' + (best < 0 ? " on" : "") + '">' + f(hv) + rk(o.hr) + '</span>' +
    '<span class="bar h' + (best < 0 ? " on" : "") + '"><i style="width:' + wd(hv).toFixed(1) + '%"></i></span>' +
    '<span class="bar a' + (best > 0 ? " on" : "") + '"><i style="width:' + wd(av).toFixed(1) + '%"></i></span>' +
    '<span class="v a' + (best > 0 ? " on" : "") + '">' + f(av) + rk(o.ar) + '</span></div>';
}
function mcSeasonHTML(figs, x, H, A){
  const h = figs[x.h.key], a = figs[x.a.key];
  if(!h || !a || !h.line.all.gp || !a.line.all.gp) return b4Sec("This season") + '<p class="mc-none">No league matches played yet</p>';
  const rows = [["Goals scored per match", "gf", "gf", 2], ["Goals conceded per match", "ga", "ga", 2, true], ["Clean sheets", "cs", "cs", 0],
    ["Failed to score", "fts", "fts", 0, true], ["Points per match: " + H.code + " at home, " + A.code + " away", "ppmHome", "ppmAway", 2]];
  const cc = clPair(H, A);
  return b4Sec("This season") + mcKey(x, H, A) +
    '<div class="mc-mirror" style="--hc:' + cc[0].data + ';--ac:' + cc[1].data + '">' + rows.map(([label, fh, fa, dp, low], i) => mcMirror(label, h.v[fh], a.v[fa], { dp, low, hr: h.rank[fh], ar: a.rank[fa] }, i)).join("") + '</div>' +
    '<p class="mc-fine">Small figures: the rank in the league. From ' + (h.line.all.gp === a.line.all.gp ? h.line.all.gp + " league matches each" : "this season's league matches") + '.</p>';
}
const mcKey = (x, H, A) => '<div class="mc-key"><span>' + clPatch(x.h, 20) + clE(H.code) + '</span><span>' + clE(A.code) + clPatch(x.a, 20) + '</span></div>';

/* ---------- after full time: the report (§1.1), the way MLS shows a match (look/mls round 4) ---------- */

/* THE DETAIL IN ONE SHAPE, whatever the server has: 022's timeline (every event, with the shirt numbers) or else 014's
   events (the goals and the sendings off); 014's statistics with 022's stats_more beside them; 022's info (the ground,
   its city, the referee); the line-ups. A match stored before 022 ran has the old blocks only, and the page shows what
   they hold. Which side the feed files an own goal under is checked against the score at 90 minutes, so it always
   counts for the side the score says (s); the man who scored it plays for the other (ps). A shoot-out's kicks are left
   out (022 marks them; the score after one is the header's note) */
const MC_GOAL = /^(goal|pen|og)$/, MC_MINOR = /^(yellow|var)$/;
const mcOther = s => s === "h" ? "a" : "h";
function mcDet(det, x){
  const o = { ev: [], full: false, adds: false, info: {}, st: null, more: null, lu: {} };
  if(!det) return o;
  const tl = Array.isArray(det.timeline) && det.timeline.length ? det.timeline : null;
  const raw = (tl || (Array.isArray(det.events) ? det.events : [])).filter(e => e && e.k && !e.so && (e.s === "h" || e.s === "a"));
  const ft = x.ft || [], fits = t => t.h === ft[0] && t.a === ft[1];
  const tally = flip => { const t = { h: 0, a: 0 }; raw.forEach(e => { if(e.m <= 90 && MC_GOAL.test(e.k)) t[e.k === "og" && flip ? mcOther(e.s) : e.s]++; }); return t; };
  const flip = !fits(tally(false)) && fits(tally(true));
  o.full = !!tl;
  o.adds = flip || fits(tally(false));
  o.ev = raw.map((e, i) => { const s = e.k === "og" && flip ? mcOther(e.s) : e.s;
    return Object.assign({}, e, { m: +e.m || 0, x: +e.x || 0, s, ps: e.k === "og" ? mcOther(s) : s, i }); })
    .sort((p, q) => p.m - q.m || p.x - q.x || p.i - q.i);
  if(det.statistics && det.statistics.h && det.statistics.a) o.st = det.statistics;
  if(det.stats_more && det.stats_more.h && det.stats_more.a) o.more = det.stats_more;
  if(det.info && typeof det.info === "object") o.info = det.info;
  const L = det.lineups;
  if(L && typeof L === "object") ["h", "a"].forEach(s => { if(L[s] && Array.isArray(L[s].xi) && L[s].xi.length) o.lu[s] = L[s]; });
  return o;
}
/* a statistic as a number from either block, or null */
const mcVal = (D, s, k) => {
  const a = D.st && D.st[s] ? D.st[s][k] : null, b = D.more && D.more[s] ? D.more[s][k] : null, v = a != null ? a : b;
  return v == null || v === "" || isNaN(+v) ? null : +v;
};
const mcMin = e => e.m + "'" + (e.x ? "+" + e.x : "");

/* A MAN'S SHORT NAME, the way a shirt or a scoresheet has it: "R. Daal" and "Ro-Zangelo Daal" are Daal, "Virgil van
   Dijk" is van Dijk. The feed's events give full names and its line-ups initials, so this is also how the two meet */
const MC_PART = /^(de|da|di|do|dos|das|del|della|van|von|der|den|ter|ten|te|le|la|el|al|ben|bin|mac)$/i;
function mcSur(n){
  const t = clStr(n).trim().split(/\s+/).filter(Boolean);
  if(t.length < 2) return t.join("");
  let k = 0;
  while(k < t.length - 1 && /^(\p{Lu}\.)+$/u.test(t[k])) k++;
  if(k) return t.slice(k).join(" ");
  let i = t.length - 1;
  while(i > 1 && MC_PART.test(t[i - 1])) i--;
  return t.slice(i).join(" ");
}
const mcNorm = s => clStr(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "");

/* THE TWO SQUADS from the line-ups, and who did what: an event finds its man by shirt number (022 has it), else by name */
function mcSquad(D){
  const out = {};
  ["h", "a"].forEach(s => {
    const l = D.lu[s];
    if(!l) return;
    const mk = (p, start) => ({ n: clStr(p.n), no: p.no != null ? p.no : null, pos: clStr(p.pos), g: clStr(p.g), sur: mcSur(p.n), start,
      ev: { g: 0, og: 0, y: 0, r: 0, off: null, on: null } });
    const xi = l.xi.map(p => mk(p, true)), subs = (Array.isArray(l.subs) ? l.subs : []).map(p => mk(p, false));
    out[s] = { xi, subs, all: xi.concat(subs), l };
  });
  return out;
}
function mcFind(sq, side, name, no){
  const S = sq[side];
  if(!S) return null;
  if(no != null){ const p = S.all.find(q => q.no != null && +q.no === +no); if(p) return p; }
  const n = mcNorm(name);
  if(!n) return null;
  return S.all.find(q => n === mcNorm(q.n)) || S.all.find(q => { const s = mcNorm(q.sur); return s.length > 2 && n.endsWith(s); }) || null;
}
function mcMarks(D, sq){
  D.ev.forEach(e => {
    const p = mcFind(sq, e.ps, e.p, e.no);
    if(e.k === "sub"){
      const off = mcFind(sq, e.ps, e.o, e.ono);
      if(off && !off.ev.off) off.ev.off = { t: mcMin(e), by: p ? p.sur : mcSur(e.p) };
      if(p && !p.ev.on) p.ev.on = { t: mcMin(e), for: off ? off.sur : mcSur(e.o) };
      return;
    }
    if(!p) return;
    if(e.k === "goal" || e.k === "pen") p.ev.g++;
    else if(e.k === "og") p.ev.og++;
    else if(e.k === "yellow") p.ev.y++;
    else if(e.k === "red" || e.k === "red2") p.ev.r++;
  });
}

/* THE SHIRTS: the shared shirt (kitShirtSVG, small) in the kit the feed says was worn, with the club's own pattern when
   that kit is the club's colour; without the feed's colours the club's identity, or its colour. A keeper in the feed's
   keeper colours, or one that stands off the outfield kit. Never a face, never a crest */
const mcHex = c => { const s = clStr(c).toLowerCase(); return /^[0-9a-f]{6}$/.test(s) ? "#" + s : /^#[0-9a-f]{6}$/.test(s) ? s : null; };
const mcRGB = c => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(clStr(c)); return m ? [1, 2, 3].map(i => parseInt(m[i], 16)) : [128, 128, 128]; };
const mcGap = (a, b) => { const p = mcRGB(a), q = mcRGB(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const mcInkOn = c => typeof artInk === "function" ? artInk(c) : clInk(c);
const MC_KEEPER = ["#2f9e5b", "#e9c46a", "#4b4d4f", "#8e6bd1"];
const mcLum = c => { const v = mcRGB(c).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
const mcCon = (a, b) => { const x = mcLum(a), y = mcLum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/* a number on a small shirt with a pattern has to read on both its colours (white on red and white stripes is half
   gone): the ink that stands off both best, its own, white or near-black, with the outline the other way */
function mcLegible(k){
  if(k.pattern && k.p2){
    const worst = c => Math.min(mcCon(c, k.body), mcCon(c, k.p2));
    k.ink = [k.ink, "#ffffff", "#111111"].sort((p, q) => worst(q) - worst(p))[0];
    k.accent = mcCon(k.ink, "#ffffff") > mcCon(k.ink, "#111111") ? "#ffffff" : "#111111";
  }
  return k;
}
function mcKit(T, l, gk, out){
  const f = l && (gk ? l.gk : l.kit), own = T.own && mcHex(T.own.c1) ? T.own : null;
  if(f && mcHex(f.p)){
    const body = mcHex(f.p), ink = mcHex(f.n) || mcInkOn(body), k = { body, ink, trim: mcHex(f.b) || ink };
    if(!gk && own && own.p && own.p !== "plain" && mcGap(body, own.c1) < 60) Object.assign(k, { pattern: own.p, p2: mcHex(own.c2) || ink });
    return mcLegible(k);
  }
  if(gk){ const b = out ? out.body : "#808080", body = MC_KEEPER.slice().sort((p, q) => mcGap(q, b) - mcGap(p, b))[0]; return { body, ink: mcInkOn(body), trim: mcInkOn(body) }; }
  if(own){ const body = mcHex(own.c1); return mcLegible({ body, ink: mcInkOn(body), trim: mcHex(own.c2) || mcInkOn(body), pattern: own.p && own.p !== "plain" ? own.p : null, p2: mcHex(own.c2) }); }
  const body = mcHex(clKit(T)) || "#5a6470";
  return { body, ink: mcInkOn(body), trim: mcInkOn(body) };
}
function mcKits(D, H, A){
  const K = {};
  [["h", H], ["a", A]].forEach(([s, T]) => { const o = mcKit(T, D.lu[s], false); K[s] = { o, g: mcKit(T, D.lu[s], true, o) }; });
  return K;
}
function mcShirt(k, no){
  const n = no != null ? String(no) : "";
  if(typeof kitShirtSVG !== "function") return '<span class="mc-tee mc-noshirt" aria-hidden="true">' + clE(n) + '</span>';
  return kitShirtSVG({ body: k.body, p2: k.p2, pattern: k.pattern, ink: k.ink, trim: k.trim, accent: k.accent }, { number: n, cls: "mc-tee", mini: true, shadow: false });
}

/* the small marks: a card (yellow, red, or a second yellow's two), the substitution's arrows, a screen for VAR */
const mcCard = k => '<svg class="mc-cardic" viewBox="0 0 16 16" aria-hidden="true">' + (k === "red2"
  ? '<rect class="y" x="2" y="1.5" width="7.5" height="10.5" rx="1.5"/><rect class="r" x="6.5" y="4" width="7.5" height="10.5" rx="1.5"/>'
  : '<rect class="' + (k === "yellow" ? "y" : "r") + '" x="4" y="1.5" width="8" height="13" rx="1.5"/>') + '</svg>';
const MC_SUBIC = '<svg class="mc-subic" viewBox="0 0 16 16" aria-hidden="true"><path class="u" d="M3.5 7L8 2l4.5 5z"/><path class="d" d="M3.5 9L8 14l4.5-5z"/></svg>';
const MC_VARIC = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>';

/* SCORERS under the header, each side's under its badge (MLS's: the name, then the minutes) */
function mcScorersHTML(D, H, A){
  const g = D.ev.filter(e => MC_GOAL.test(e.k));
  if(!g.length) return "";
  const col = (s, T) => {
    const by = [];  /* the minute keeps to the name (a no-break space): "63'" never sits alone on a line at 320 */
    g.filter(e => e.s === s).forEach(e => {
      const n = mcSur(e.p) + (e.k === "og" ? " (o.g.)" : ""), t = mcMin(e) + (e.k === "pen" ? " (pen.)" : "");
      const o = by.find(b => b.n === n);
      if(o) o.t.push(t); else by.push({ n, t: [t] });
    });
    return '<ul class="' + s + '" aria-label="' + clE(T.name) + ' goals">' + by.map(b => '<li><b>' + clE(b.n) + '</b>\u00a0' + clE(b.t.join(", ")) + '</li>').join("") + '</ul>';
  };
  return '<div class="mc-scorers">' + col("h", H) + '<span class="ball">' + ico("ball") + '</span>' + col("a", A) + '</div>';
}

/* KEY EVENTS (MLS's play-by-play, research/mls-style.md §5.8-5.9): a rail down the left with each moment's mark and
   minute, the newest at the top; a goal is a card in its club's colour with the score as it then stood; full time,
   half-time (when the goals add up to the score) and kick-off are cards across. Key events are the goals, the sendings
   off and the substitutions; All events adds the bookings and VAR (022's timeline only: 014 kept neither) */
function mcEvText(e){
  const P = e.p ? '<b>' + clE(e.p) + '</b>' : "", why = e.c ? " (" + clE(mcUp(e.c)) + ")" : "";
  switch(e.k){
    case "goal": return ["Goal", P + (e.a ? ", assisted by " + clE(e.a) : "") + "."];
    case "pen": return ["Penalty", P + " scores from the spot."];
    case "og": return ["Own goal", "Own goal by " + P + "."];
    case "miss": return ["Missed penalty", P + " misses from the spot."];
    case "yellow": return ["Yellow card", P + " is booked" + why + "."];
    case "red": return ["Red card", P + " is sent off" + why + "."];
    case "red2": return ["Second yellow", P + " is sent off after a second yellow."];
    case "sub": return ["Substitution", P + " on, " + clE(e.o || "a team-mate") + " off."];
    case "var": return ["VAR", clE(e.d || "A decision") + (P ? ": " + P : "") + "."];
  }
  return [clE(e.k), P];
}
function mcEvIcon(e){
  if(MC_GOAL.test(e.k)) return ico("ball");
  if(e.k === "miss") return ico("close");
  if(e.k === "sub") return MC_SUBIC;
  if(e.k === "var") return MC_VARIC;
  return mcCard(e.k);
}
function mcKe(all){
  try{ audio(); }catch(e){}
  const v = clV();
  v.ke = !!all;
  let el = null, seg = null;
  try{ el = document.getElementById("mcpbp"); seg = document.getElementById("mckeseg"); }catch(e){}
  if(!el || !seg || !seg.querySelectorAll){ render(); return; }
  el.classList.toggle("all", !!all);
  seg.setAttribute("data-on", all ? "a" : "h");
  Array.prototype.forEach.call(seg.querySelectorAll("button"), (b, i) => b.setAttribute("aria-pressed", String(!!i === !!all)));
  /* the moments that come in rise into place; a tap never waits for it */
  if(all && typeof moOK === "function" && moOK())
    Array.prototype.forEach.call(el.querySelectorAll(".mc-ev.minor"), r => { try{ r.animate([{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }],
      { duration: 220, easing: typeof moEase === "function" ? moEase() : "ease-out" }); }catch(e){} });
}
function mcEventsHTML(det, D, x, H, A, v){
  if(det === undefined) return b4Sec("The match") + '<div class="lgskel mc-evskel"></div>';
  if(!det) return "";
  const ev = D.ev;
  if(!ev.length) return b4Sec("The match") + '<p class="mc-none">' + (x.ft[0] + x.ft[1] ? "No details from this match" : "No goals") + '</p>';
  const cc = clPair(H, A), sq = mcSquad(D), K = mcKits(D, H, A), run = {}, sc = { h: 0, a: 0 }, ht = { h: 0, a: 0 };
  ev.forEach(e => { if(MC_GOAL.test(e.k)){ sc[e.s]++; run[e.i] = sc.h + "–" + sc.a; if(e.m <= 45) ht[e.s]++; } });
  const chip = s => '<span class="mc-schip">' + clPatch(x.h, 24) + '<i>' + s + '</i>' + clPatch(x.a, 24) + '</span>';
  const mark = (t, s, sub) => '<div class="mc-ev mark"><b>' + clE(t) + '</b>' + (s ? chip(s) : "") + (sub ? '<small>' + clE(sub) + '</small>' : "") + '</div>';
  const extra = x.end && x.end !== "REG", rows = [];
  rows.push(extra ? mark(x.end === "PEN" ? "Penalties" : "After extra time", x.fin ? x.fin[0] + "–" + x.fin[1] : "") : mark("Full time", x.ft[0] + "–" + x.ft[1]));
  let phase = 3;
  const cross = to => { while(phase > to){ if(phase === 3 && extra) rows.push(mark("90 minutes", x.ft[0] + "–" + x.ft[1])); if(phase === 2 && D.adds) rows.push(mark("Half-time", ht.h + "–" + ht.a)); phase--; } };
  for(let j = ev.length - 1; j >= 0; j--){
    const e = ev[j];
    cross(e.m > 90 ? 3 : e.m > 45 ? 2 : 1);
    const [title, text] = mcEvText(e), p = mcFind(sq, e.ps, e.p, e.no), no = e.no != null ? e.no : p ? p.no : null;
    const goal = MC_GOAL.test(e.k), kit = K[e.ps][p && p.pos === "G" ? "g" : "o"];
    rows.push('<div class="mc-ev k-' + e.k + " " + e.s + (goal ? " goal" : "") + (MC_MINOR.test(e.k) ? " minor" : "") + '"' + (goal ? ' style="--tc:' + cc[e.s === "h" ? 0 : 1].data + '"' : "") + '>' +
      '<span class="rail"><i>' + mcEvIcon(e) + '</i><em>' + e.m + "'" + (e.x ? '<small>+' + e.x + "'</small>" : "") + '</em></span>' +
      '<div class="c"><div class="t"><b>' + title + '</b>' + (goal && D.adds && run[e.i] ? '<span class="mc-run">' + run[e.i] + '</span>' : "") + clPatch(e.s === "h" ? x.h : x.a, 20) + '</div>' +
      '<div class="d">' + (e.p ? '<span class="sh">' + mcShirt(kit, no) + '</span>' : "") + '<p>' + text + '</p></div></div></div>');
  }
  cross(1);
  rows.push(mark("Kick-off", "", clTime(x.ko)));
  const all = !!v.ke, minor = ev.some(e => MC_MINOR.test(e.k));
  const seg = minor ? '<div class="mc-pill mc-keseg" id="mckeseg" role="group" aria-label="Which events" data-on="' + (all ? "a" : "h") + '">' +
    '<button aria-pressed="' + !all + '" onclick="mcKe(false)">Key events</button><button aria-pressed="' + all + '" onclick="mcKe(true)">All events</button></div>' : "";
  return b4Sec("The match") + seg + '<div class="mc-tl mc-pbp' + (all ? " all" : "") + '" id="mcpbp">' + rows.join("") + '</div>';
}

/* MATCH STATS (MLS's §5.5): the key, possession as a ring, the figures side by side on two half tracks in the clubs'
   colours. Overview has the card with shots and shots on target and a way to the rest; the Stats tab has every figure
   the feed sent, then MLS's grouped bars for the shooting and, when 022 has them, the passing */
const MC_STATS = [["Shots", "shots"], ["Shots on target", "on"], ["Shots off target", "offgoal"], ["Blocked shots", "blocked"], ["Expected goals", "xg", 2],
  ["Possession", "poss", 0, false, "%"], ["Corners", "corners"], ["Offsides", "offsides", 0, true], ["Fouls", "fouls", 0, true], ["Free kicks", "fk"],
  ["Yellow cards", "yellow", 0, true], ["Red cards", "red", 0, true], ["Saves", "saves"], ["Passes", "passes"], ["Accurate passes", "passok"],
  ["Pass accuracy", "passpct", 0, false, "%"]];
function mcRowsHTML(D, rows){
  const r = rows.filter(q => mcVal(D, "h", q[1]) != null || mcVal(D, "a", q[1]) != null);
  return r.length ? '<div class="mc-mirror in">' + r.map(([label, k, dp, low, suf], i) => mcMirror(label, mcVal(D, "h", k), mcVal(D, "a", k), { dp, low, suf }, i)).join("") + '</div>' : "";
}
function mcDonutHTML(D, H, A){
  const hp = mcVal(D, "h", "poss"), ap = mcVal(D, "a", "poss");
  if(hp == null || ap == null || !(hp + ap > 0)) return "";
  const h = hp / (hp + ap) * 100, g = 1.2;
  /* each side's arc starts at the top, the home side's round to the left and the away side's to the right, and draws
     along its length on its first view (the motion layer's data-mo; --len is where it starts from) */
  const arc = (cls, v, flip) => v > g ? '<circle class="arc ' + cls + '" cx="80" cy="80" r="72" pathLength="100" stroke-dasharray="' + (v - g).toFixed(2) + ' 200" stroke-dashoffset="' + (-g / 2) +
    '" style="--len:' + (v - g).toFixed(2) + 'px" transform="' + (flip ? "translate(160 0) scale(-1 1) " : "") + 'rotate(-90 80 80)"/>' : "";
  return '<div class="mc-donut" role="img" aria-label="Possession: ' + clE(H.name) + ' ' + Math.round(hp) + '%, ' + clE(A.name) + ' ' + Math.round(ap) + '%">' +
    '<b aria-hidden="true">' + Math.round(hp) + '%</b><span class="ring" aria-hidden="true"><svg viewBox="0 0 160 160">' + arc("h", h, true) + arc("a", 100 - h, false) + '</svg><small>Possession</small></span>' +
    '<b aria-hidden="true">' + Math.round(ap) + '%</b></div>';
}
function mcSumStatsHTML(D, x, H, A){
  if(!D.st) return "";
  const cc = clPair(H, A);
  return b4Sec("Match stats") + '<div class="mc-scard" style="--hc:' + cc[0].data + ';--ac:' + cc[1].data + '">' + mcKey(x, H, A) + mcDonutHTML(D, H, A) +
    mcRowsHTML(D, MC_STATS.filter(r => r[1] === "shots" || r[1] === "on")) +
    '<button class="mc-more" onclick="mcTab(\'st\')">View full stats<span aria-hidden="true">›</span></button></div>';
}
function mcStatsHTML(D, x, H, A){
  if(!D.st) return "";
  const cc = clPair(H, A), donut = mcDonutHTML(D, H, A);
  return b4Sec("Match stats") + '<div class="mc-scard" style="--hc:' + cc[0].data + ';--ac:' + cc[1].data + '">' + mcKey(x, H, A) + donut +
      mcRowsHTML(D, MC_STATS.filter(r => !(donut && r[1] === "poss"))) + '</div>' +
    mcVBarsHTML(D, "Shooting", [["Shots", "shots"], ["On target", "on"], ["Expected goals", "xg", 2], ["In the box", "inbox"], ["Outside the box", "outbox"], ["Blocked", "blocked"]], x, H, A, cc) +
    mcVBarsHTML(D, "Passing", [["Passes", "passes"], ["Accurate passes", "passok"], ["Accuracy (%)", "passpct"]], x, H, A, cc);
}
/* MLS's grouped bars (§5.6): a card that scrolls sideways, each figure two bars from the club's colour at the top to
   almost nothing at the baseline, the value over each and the club's patch under it */
function mcVBarsHTML(D, title, groups, x, H, A, cc){
  const g = groups.map(r => [r[0], mcVal(D, "h", r[1]), mcVal(D, "a", r[1]), r[2] || 0]).filter(r => r[1] != null && r[2] != null);
  if(!g.length) return "";
  const f = (v, dp) => dp ? v.toFixed(dp) : String(Math.round(v));
  return b4Sec(title) + '<div class="mc-vcard" style="--hc:' + cc[0].data + ';--ac:' + cc[1].data + '"><div class="mc-vbars" tabindex="0" role="group" aria-label="' + clE(title) + '">' +
    g.map(([lab, h, a, dp]) => {
      const hi = Math.max(h, a), pc = n => hi > 0 && n > 0 ? Math.max(4, n / hi * 100) : 0;
      return '<div class="mc-vg" role="img" aria-label="' + clE(lab) + ': ' + clE(H.name) + ' ' + f(h, dp) + ', ' + clE(A.name) + ' ' + f(a, dp) + '"><small>' + clE(lab) + '</small>' +
        '<div class="pl"><span class="b h"><em>' + f(h, dp) + '</em><i style="--v:' + pc(h).toFixed(1) + '"></i></span><span class="b a"><em>' + f(a, dp) + '</em><i style="--v:' + pc(a).toFixed(1) + '"></i></span></div>' +
        '<div class="base">' + clPatch(x.h, 22) + clPatch(x.a, 22) + '</div></div>';
    }).join("") + '</div></div>';
}

/* MATCH INFO (MLS's key-value card, §5.8): what we know of the match, only the rows we have. The ground, its city and
   the referee are 022's; a match stored before it has the competition, the round, the day and the kick-off */
const MC_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MC_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function mcInfoHTML(D, x, C){
  const i = D.info || {}, d = new Date(x.ko);
  const rows = [["Competition", C.name], ["Round", clRkLabel(clRk(x))], ["Date", MC_DAYS[d.getDay()] + " " + d.getDate() + " " + MC_MONTHS[d.getMonth()] + " " + d.getFullYear()],
    ["Kick-off", clTime(x.ko)], ["Stadium", i.venue], ["City", i.city], ["Referee", i.ref ? i.ref + (i.refn ? " (" + i.refn + ")" : "") : ""]].filter(r => r[1]);
  return b4Sec("Match info") + '<dl class="mc-info">' + rows.map(r => '<div><dt>' + r[0] + '</dt><dd>' + clE(r[1]) + '</dd></div>').join("") + '</dl>';
}

/* LINE-UPS (MLS's §5.4 pill and lineup pitch): the two clubs in a pill, your club's open first (the followed club, the
   one your club card supports); its formation on half a pitch, each man a shirt in the kit with his number and his
   name under it, the keeper at the bottom; then the eleven, the substitutes and the manager. After full time the
   goals, the cards and who went off are marked. The pitch is the eleven who started (the list says who came on) */
const MC_POS = { G: "Goalkeeper", D: "Defender", M: "Midfielder", F: "Forward" };
const MC_PITCH = '<svg class="mc-pitchbg" viewBox="0 0 340 420" preserveAspectRatio="none" aria-hidden="true"><path class="f" d="M30 4H310L336 404Q337 416 324 416H16Q3 416 4 404Z"/>' +
  '<g class="l"><path d="M30 4H310L336 404Q337 416 324 416H16Q3 416 4 404Z"/><path d="M27.6 42H312.4"/><path d="M108 42A62 50 0 0 0 232 42"/>' +
  '<path d="M76 416L82 334H258L264 416"/><path d="M127 416L130 388H210L213 416"/><path d="M138 334A34 22 0 0 1 202 334"/></g></svg>';
function mcLu(s){
  try{ audio(); }catch(e){}
  const v = clV();
  v.lu = s;
  let h = null, a = null, seg = null;
  try{ h = document.getElementById("mclu-h"); a = document.getElementById("mclu-a"); seg = document.getElementById("mcluseg"); }catch(e){}
  if(!h || !a || !seg || !seg.querySelectorAll){ render(); return; }
  h.hidden = s !== "h"; a.hidden = s !== "a";
  seg.setAttribute("data-on", s);
  Array.prototype.forEach.call(seg.querySelectorAll("button"), b => b.setAttribute("aria-pressed", String(b.getAttribute("data-s") === s)));
}
function mcLineupsHTML(det, D, x, H, A, v, done){
  if(det === undefined) return '<div class="lgskel mc-luskel"></div>';
  if(!D.lu.h && !D.lu.a){
    const soon = !done && x.st !== "live" && x.st !== "paused";
    return '<div class="lgempty mc-luempty"><b>' + (soon ? "Line-ups aren't out yet" : "No line-ups for this match") + '</b><span>' +
      (soon ? "They usually come about an hour before kick-off." : "The feed didn't send them for this match.") + '</span></div>';
  }
  const fk = clFollowed(), on = v.lu === "h" || v.lu === "a" ? v.lu : fk && fk === clStr(x.a.key) ? "a" : "h";
  const sq = mcSquad(D), K = mcKits(D, H, A);
  if(done) mcMarks(D, sq);
  const seg = '<div class="mc-pill mc-luseg" id="mcluseg" role="group" aria-label="Whose line-up" data-on="' + on + '">' +
    [["h", x.h, H], ["a", x.a, A]].map(([s, t, T]) => '<button data-s="' + s + '" aria-pressed="' + (s === on) + '" onclick="mcLu(\'' + s + '\')">' + clPatch(t, 26) + '<span>' + clE(T.code) + '</span></button>').join("") + '</div>';
  return seg + ["h", "a"].map(s => '<div class="mc-lu" id="mclu-' + s + '"' + (s === on ? "" : " hidden") + '>' + mcSideHTML(sq[s], s === "h" ? H : A, K[s], done) + '</div>').join("");
}
function mcSideHTML(S, T, K, done){
  if(!S) return '<div class="lgempty mc-luempty"><b>No line-up for ' + clE(T.name) + '</b><span>The feed didn\'t send theirs for this match.</span></div>';
  const l = S.l, list = ps => '<div class="mc-lulist">' + ps.map(p => mcLuRow(p, K, done)).join("") + '</div>';
  return (l.f ? '<p class="mc-fmn">' + clE(l.f) + '</p>' : "") + mcPitchHTML(S, T, K, done) +
    b4Sec("Starting XI") + list(S.xi) + (S.subs.length ? b4Sec("Substitutes") + list(S.subs) : "") +
    (l.coach ? b4Sec("Manager") + '<div class="mc-lulist"><div class="mc-lr mgr"><span class="n"><b>' + clE(l.coach) + '</b><small>Manager</small></span></div></div>' : "");
}
/* what a man did, as marks: goals, own goals, a card */
function mcPlMarks(e){
  let s = "";
  for(let i = 0; i < Math.min(e.g, 4); i++) s += '<span class="mg">' + ico("ball") + '</span>';
  for(let i = 0; i < Math.min(e.og, 2); i++) s += '<span class="mg og">' + ico("ball") + '</span>';
  if(e.r) s += mcCard("red"); else if(e.y) s += mcCard("yellow");
  return s;
}
function mcPlSay(e){
  const w = [];
  if(e.g) w.push(e.g === 1 ? "scored" : "scored " + e.g);
  if(e.og) w.push("an own goal");
  if(e.r) w.push("sent off"); else if(e.y) w.push("booked");
  return w.join(", ");
}
function mcLuRow(p, K, done){
  const e = p.ev, kit = p.pos === "G" ? K.g : K.o, say = done ? mcPlSay(e) : "";
  const sw = !done ? "" : e.off ? '<span class="sw"><i class="up" aria-hidden="true">▲</i><span class="mc-vh">Replaced by </span>' + clE(e.off.by) + ' ' + clE(e.off.t) + '</span>'
    : e.on ? '<span class="sw"><i class="dn" aria-hidden="true">▼</i><span class="mc-vh">Came on for </span>' + clE(e.on.for) + ' ' + clE(e.on.t) + '</span>' : "";
  return '<div class="mc-lr"><span class="sh">' + mcShirt(kit, p.no) + '</span><span class="n"><b>' + clE(p.n) + '</b><small>' +
      (p.no != null ? '<span class="mc-vh">Number ' + clE(p.no) + ', </span>' : "") + clE(MC_POS[p.pos] || "") + (say ? '<span class="mc-vh">, ' + say + '</span>' : "") + '</small></span>' +
    '<span class="x">' + (done ? '<span class="mk" aria-hidden="true">' + mcPlMarks(e) + '</span>' : "") + sw + '</span></div>';
}
/* the pitch: the feed's grid (row 1 the keeper; column 1 the side's left, so on a pitch drawn upward its left is ours),
   or the positions where a feed has no grid. Half a pitch in a little perspective, rows from the keeper up */
function mcPitchHTML(S, T, K, done){
  const xi = S.xi, rows = {}, grid = xi.every(p => /^\d+:\d+$/.test(p.g));
  xi.forEach((p, i) => {
    const rc = grid ? p.g.split(":").map(Number) : [{ G: 1, D: 2, M: 3, F: 4 }[p.pos] || 3, i];
    (rows[rc[0]] = rows[rc[0]] || []).push({ p, c: rc[1] });
  });
  const keys = Object.keys(rows).map(Number).sort((a, b) => a - b), R = keys.length;
  let out = "";
  keys.forEach((r, k) => {
    const row = rows[r].sort((a, b) => a.c - b.c), n = row.length;
    const vy = k === 0 ? .87 : R <= 2 ? .4 : .66 - (k - 1) * (.54 / (R - 2)), y = 4 + vy * 412, hw = 140 + 26 * (y - 4) / 412;
    row.forEach(({ p }, j) => {
      const xx = 170 + ((j + .5) / n - .5) * 2 * hw * .9, kit = p.pos === "G" ? K.g : K.o, off = done && p.ev.off;
      out += '<div class="mc-pl" style="left:' + (xx / 3.4).toFixed(2) + '%;top:' + (y / 4.2).toFixed(2) + '%;--n:' + Math.max(3, n) + '"><div class="mc-pi">' +
        '<span class="sh">' + mcShirt(kit, p.no) + (done ? '<span class="mk">' + mcPlMarks(p.ev) + '</span>' : "") + (off ? '<span class="off">▼</span>' : "") + '</span>' +
        '<span class="nm">' + clE(p.sur || p.n) + '</span></div></div>';
    });
  });
  return '<div class="mc-pitch" role="img" aria-label="' + clE(T.name) + (S.l.f ? ", " + clE(S.l.f) : "") + ', the eleven who started on the pitch; the list follows">' + MC_PITCH + out + '</div>';
}

/* YOUR LEAGUE ON THIS MATCH: from the first of your cards that has it, its league's board (Call It's reveal, loaded
   once in a while). Calls stay hidden until kick-off, so this is only drawn after it */
function mcBoard(fid){
  try{
    for(const id of Object.keys(CL.card || {})){
      if(!clF(id).some(f => String(f.id) === String(fid))) continue;
      const k = CL.card[id], series = k && k.card && k.card.series, lg = (CL.leagues || []).find(l => l.series === series);
      if(!lg) continue;
      const key = lg.id + ":" + id;
      if(clOnce("mcb:" + key, 60000)) clLoadBoard(lg.id, id);
      return { lg, b: CL.board[key] || null, rules: k.rules || null };
    }
  }catch(e){}
  return null;
}
function mcCallsHTML(x, H, A, hc, ac, done){
  const L = mcBoard(x.id);
  if(!L || !L.b) return "";
  const bf = (L.b.fixtures || []).find(f => String(f.id) === String(x.id)) || {};
  const ms = (L.b.members || []).filter(m => m.calls && m.calls[x.id]).sort((p, q) => (q.me ? 1 : 0) - (p.me ? 1 : 0));
  if(!ms.length) return "";
  /* a match moved out of the card's window counts for nothing on it, so it gets no points here either */
  const P = window.PLScore, ft = done && bf.in !== false ? x.ft : null, exact = [];
  const mult = L.rules && +L.rules.armband > 1 ? +L.rules.armband : 2;
  const rows = ms.map(m => {
    const c = m.calls[x.id], arm = String(m.armband) === String(x.id);
    let pts = null, cls = "";
    /* the server's own points and flags once it has scored the call ([h, a, points, flags]), so this page and the
       table never disagree; until then worked out the same way here, with the crowd as it stood at kick-off */
    const r = !ft ? null : c[2] != null ? { pts: +c[2] || 0, flags: +c[3] || 0 }
      : P && P.points ? P.points(c[0], c[1], ft[0], ft[1], L.rules, bf.crowd || null) : null;
    if(r){
      pts = r.pts * (arm ? mult : 1);
      cls = r.flags & 4 ? " exact" : r.flags & 1 ? " right" : " off";
      if(r.flags & 4) exact.push(m.me ? "You" : clStr(m.display_name));
    }
    return '<div class="mc-call' + cls + (m.me ? " me" : "") + '">' + clCrest(m, 24) + '<span class="n">' + clE(m.me ? "You" : m.display_name) + '</span>' +
      (arm ? '<span class="cl-c sm">C</span>' : "") + '<b>' + c[0] + '–' + c[1] + '</b>' + (pts != null ? '<em>' + (pts ? "+" + pts : "0") + '</em>' : "") + '</div>';
  }).join("");
  const sp = bf.league;
  const split = sp && sp.n ? '<div class="cl-split" role="img" aria-label="' + sp.h + ' for ' + clE(H.name) + ', ' + sp.d + ' for a draw, ' + sp.a + ' for ' + clE(A.name) + '">' +
    (sp.h ? '<span style="flex:' + sp.h + ';background:' + hc + ';color:' + clInk(hc) + '">' + sp.h + '</span>' : "") + (sp.d ? '<span class="d" style="flex:' + sp.d + '">' + sp.d + '</span>' : "") +
    (sp.a ? '<span style="flex:' + sp.a + ';background:' + ac + ';color:' + clInk(ac) + '">' + sp.a + '</span>' : "") + '</div>' +
    '<div class="cl-splitlab"><span>' + clE(H.name) + '</span><span>Draw</span><span>' + clE(A.name) + '</span></div>' : "";
  return b4Sec(done ? "How " + clStr(L.lg.name) + " called it" : clStr(L.lg.name) + "'s calls") + split + '<div class="mc-calls">' + rows + '</div>' +
    (exact.length ? '<p class="mc-called">Called it: ' + clE(exact.length > 2 ? exact.slice(0, -1).join(", ") + " and " + exact[exact.length - 1] : exact.join(" and ")) + '.</p>' : "");
}

/* THE BRAVE CALL (§1.1 report item 5): your call against a low chance, as it stood at kick-off */
function mcBraveHTML(m, x, H, A){
  const c = mcMyCall(x.id);
  if(!c || !clPlayed(x)) return "";
  const ch = mcStats().chance(m.rows.filter(r => r.ko < x.ko), x.h.key, x.a.key, x);
  if(!ch) return "";
  const pick = c[0] > c[1] ? "h" : c[0] < c[1] ? "a" : "d", pct = ch[pick];
  if(pct >= 25) return "";
  const res = x.ft[0] > x.ft[1] ? "h" : x.ft[0] < x.ft[1] ? "a" : "d";
  const who = pick === "h" ? H.name : pick === "a" ? A.name : "a draw";
  return '<p class="mc-brave">You called ' + clE(who) + ' at ' + pct + '%' + (res === pick ? ", and you were right." : ". Brave.") + '</p>';
}

/* ---------- MC v3: THE PAGES STREAM (_plans/match-centre-v3.md §1.1 items 6–7) ----------
   The competition page's Leaders and Stats tabs, the player sheet, and the middle of the club page: its position this
   season, this season against the league, its scorers, its absentees, and the story line of its next match. pl.js
   draws the rest of both pages and asks for these once this file is here. The charts are the charts stream's
   (clChart in pl.js: "" when they are not here), so each part also stands on its own numbers. */

/* how long ago, plainly: "2h ago" */
function mcAgo(ms){
  if(!(ms > 0)) return "";
  const n = Math.max(0, Math.round((Date.now() - ms) / 60000));
  return n < 2 ? "just now" : n < 60 ? n + " min ago" : n < 1440 ? Math.round(n / 60) + "h ago" : n < 2880 ? "yesterday" : Math.round(n / 1440) + " days ago";
}
const mcUp = s => clStr(s).charAt(0).toLowerCase() + clStr(s).slice(1);

/* THE LEADERS (match-centre.md §1.3; 014's pl_leaders rows {r, n, t, tn, mp, min, g, a, y, rc}, public to read): a
   competition's three lists, read when its Leaders tab or one of its club pages first wants them, kept half an hour
   (they change once a night), asked at most once a minute; a failed read is tried again after a minute */
const MC_LEAD = { goals: { tab: "Goals", f: "g", one: "goal", many: "goals", top: "Top scorer" },
  assists: { tab: "Assists", f: "a", one: "assist", many: "assists", top: "Top for assists" },
  cards: { tab: "Cards", f: "y", one: "yellow card", many: "yellow cards", top: "Most booked" } };
/* number one's shirt (the icon set's, filled): his club's kit colour, the figure on its back in the ink that reads on it */
const MC_SHIRT = "M15.5 3a3.5 3.5 0 0 1-7 0L3 6.5l2.5 4 2-1.2V21h9V9.3l2 1.2 2.5-4z";
/* a list by its figure, the feed's order between equals */
const mcLeadSort = (rows, kind) => { const f = MC_LEAD[kind].f;
  return rows.filter(p => p && p.n).map((p, i) => [p, i]).sort((a, b) => (b[0][f] | 0) - (a[0][f] | 0) || a[1] - b[1]).map(x => x[0]); };
/* a shared place for a shared figure */
const mcLeadRank = (list, p, f) => 1 + list.filter(o => (o[f] | 0) > (p[f] | 0)).length;
/* the season's lists by kind: {goals: {rows, at}, ...}; undefined while the first read is on its way */
function mcLeadNeed(comp, season){
  const C = CL.lead || (CL.lead = {}), c = C[comp];
  if((!c || Date.now() - c.at > 30 * 60e3) && clOnce("lead:" + comp, 60000)){
    const set = (all, ok) => { C[comp] = { at: ok ? Date.now() : Date.now() - 29 * 60e3, all }; };
    try{
      const sb = sbClient();
      if(sb && sb.from) Promise.resolve(sb.from("pl_leaders").select("season,kind,rows,fetched_at").eq("competition_id", comp))
        .then(r => { if(r && !r.error && Array.isArray(r.data)) set(r.data, true); else set([], false); clRedraw(); }, () => { set([], false); clRedraw(); });
      else set([], false);
    }catch(e){ set([], false); }
  }
  const d = C[comp];
  if(!d) return undefined;
  const ok = d.all.filter(x => x && MC_LEAD[x.kind] && Array.isArray(x.rows));
  const ss = [...new Set(ok.map(x => clStr(x.season)))].sort(), s = season != null && ss.includes(clStr(season)) ? clStr(season) : ss[ss.length - 1];
  const out = {};
  ok.filter(x => clStr(x.season) === s).forEach(x => { out[x.kind] = { rows: mcLeadSort(x.rows, x.kind), at: Date.parse(x.fetched_at) || 0 }; });
  return out;
}
function mcLead(k){ audio(); const v = clV(); v.lk = k; render(); }
/* THE LEADERS TAB: Goals · Assists · Cards (Cards only when the feed has them, decision 3). Number one on a dark card
   with his figure on a shirt in his club's kit colour (no photo); then 2 to 10 as rows; a tap opens his season */
function mcLeadersHTML(C, m, v){
  const L = mcLeadNeed(C.id, m.season);
  if(L === undefined) return '<div class="lgskel"></div>';
  const kinds = Object.keys(MC_LEAD).filter(k => L[k] && L[k].rows.length);
  if(!kinds.length) return '<div class="lgempty"><b>No leaders yet</b><span>Leaders arrive with the next sync.</span></div>';
  const kind = kinds.includes(v.lk) ? v.lk : kinds[0], K = MC_LEAD[kind], list = L[kind].rows.slice(0, 10), fk = clFollowKey(m);
  const one = list[0], T1 = clTeam({ key: one.t, name: one.tn }), n1 = one[K.f] | 0;
  const kit = clKit(T1), ink = clInk(kit);   /* a club nobody knows: clKit's neutral grey (was a gold shirt: look/palette) */
  const joint = list.filter(p => (p[K.f] | 0) === n1).length > 1;
  const go = i => 'mcPlayer(\'' + C.id + '\',\'' + kind + '\',' + i + ')';
  const card = '<button class="b4card dark mc-lead1" onclick="' + go(0) + '">' +
    /* the shirt is the app's own (kitShirtSVG, look/mls-art), the icon set's where it isn't loaded */
    '<span class="mc-fg">' + (typeof kitShirtSVG === "function" ? kitShirtSVG({ body: kit, ink, trim: ink, accent: kit }, { number: n1, size: 96, cls: "mc-kit", mini: true }) :
      '<svg class="mc-shirt" viewBox="0 0 24 24" width="96" height="96" aria-hidden="true"><path d="' + MC_SHIRT + '" fill="' + clE(kit) + '"/>' +
      '<text x="12" y="17.2" text-anchor="middle" fill="' + ink + '">' + n1 + '</text></svg>') +
      '<small>' + (n1 === 1 ? K.one : K.many) + '</small></span>' +
    '<span class="who"><span class="cl-kick">' + (joint ? "Joint " + mcUp(K.top) : K.top) + '</span><b class="nm">' + clE(one.n) + '</b>' +
      '<span class="club">' + clPatch({ key: one.t, name: one.tn }, 22) + '<span>' + clE(T1.name) + '</span></span>' +
      '<small class="meta">' + (one.mp | 0) + ' matches · ' + (one.min | 0) + ' min' + (kind === "cards" && one.rc ? ' · ' + one.rc + ' red' : "") + '</small></span></button>';
  const rows = list.slice(1).map((p, j) => {
    const T = clTeam({ key: p.t, name: p.tn });
    return '<button class="mc-lrow' + (fk && p.t === fk ? " fol" : "") + '" onclick="' + go(j + 1) + '"><span class="rk">' + mcLeadRank(list, p, K.f) + '</span>' + clPatch({ key: p.t, name: p.tn }, 22) +
      '<span class="nm"><b>' + clE(p.n) + '</b><small>' + clE(T.name) + (kind === "cards" && p.rc ? " · " + p.rc + " red" : "") + '</small></span><span class="mp">' + (p.mp | 0) + '</span><span class="mc-fg">' + (p[K.f] | 0) + '</span></button>';
  }).join("");
  return clSubTabs(kinds.map(k => [k, MC_LEAD[k].tab]), kind, "mcLead", "Which list") + card +
    (rows ? '<div class="b4card cream mc-leadlist"><div class="mc-lrow hd" aria-hidden="true"><span>#</span><span></span><span>Player</span><span>MP</span><span>' + K.tab + '</span></div>' + rows + '</div>' : "") +
    '<p class="mc-fine">' + (L[kind].at ? "Updated " + mcAgo(L[kind].at) + ". " : "") + 'Tap a player for his season.</p>';
}
/* THE PLAYER SHEET: his season line and his club; no player pages */
function mcPlayer(comp, kind, i){
  audio();
  const L = mcLeadNeed(comp, (CL.mc[comp] || {}).season), p = L && L[kind] && L[kind].rows[i];
  if(!p) return;
  const C = CL_COMPS.find(c => c.id === comp) || { name: "" }, T = clTeam({ key: p.t, name: p.tn }), v = clV();
  const cell = (n, lab) => '<span><b>' + (n | 0) + '</b><small>' + lab + '</small></span>';
  const per = p.g > 0 && p.min > 0 ? "A goal every " + Math.round(p.min / p.g) + " minutes." : p.a > 0 && p.min > 0 ? "An assist every " + Math.round(p.min / p.a) + " minutes." : "";
  const here = v.s === "club" && v.team === p.t;
  sheet('<div class="mc-psheet"><span class="cl-kick">' + clE(C.name) + ' · this season</span><h2>' + clE(p.n) + '</h2>' +
    '<p class="mc-psclub">' + clPatch({ key: p.t, name: p.tn }, 28) + '<span>' + clE(T.name) + '</span></p>' +
    '<div class="mc-psgrid">' + cell(p.g, "Goals") + cell(p.a, "Assists") + cell(p.mp, "Matches") + cell(p.min, "Minutes") + cell(p.y, "Yellow cards") + cell(p.rc, "Red cards") + '</div>' +
    (per ? '<p class="mc-psline">' + per + '</p>' : "") +
    (here ? "" : b4Btn(clE(T.name) + " ›", "closeSheet();clClubGo('" + comp + "','" + clE(p.t) + "')", "dark")) +
    '<button class="acnot" onclick="closeSheet()">Close</button></div>');
}

/* THE STATS TAB: each chart under its heading with one line on what to look at. A cup's league stage gets the race and
   the biggest wins only. Without the charts module the numbers this file can work out itself stand in: the biggest
   wins as a list, home and away as a plain table */
function mcStatsTabHTML(C, m, v){
  const cup = clCupStage(C.id), fk = clFollowKey(m), fc = fk ? clKit(clTeam({ key: fk })) : null;   /* look/mls: your club in its own colour */
  const sec = (title, cap, html) => html ? b4Sec(title) + '<p class="mc-cap">' + cap + '</p>' + html : "";
  const chart = (fn, ...a) => { const s = clChart(fn, ...a); return s ? '<div class="mc-chart mcs-' + fn + '">' + s + '</div>' : ""; };
  const body = sec("The race", cup ? "Who's going through: points after each matchday." : "Who's pulling away: points after each matchday.", chart("race", m, { follow: fk, n: 6, fc })) +
    (cup ? "" : sec("Goals for and against", "Scored and conceded, the best goal difference first.", chart("goals", m, { follow: fk, fc }))) +
    (cup ? "" : sec("Home and away", "Who makes their ground count, and who travels well.", chart("homeAway", m, fk || undefined) || mcHomeAwayHTML(C, m, fk))) +
    (cup ? "" : sec("Form", "The last five of every club, newest on the right.", chart("form", m, { follow: fk, fc }))) +
    sec("Biggest wins", "The widest margins of the season so far.", chart("bigWins", m, 5) || mcBigWinsHTML(C, m, 5));
  return body || '<div class="lgempty"><b>No stats yet</b><span>The numbers start with the season\'s first results.</span></div>';
}
/* home and away as a plain table: won-drawn-lost and points, the table's order (look/mls round 3: on MLS's
   standings, stdHTML; the place and the patch stay as the figures scroll) */
function mcHomeAwayHTML(C, m, fk){
  const M = mcStats(), T = m.table.filter(t => t.p);
  if(!M || !T.length) return "";
  const rec = s => s.w + "-" + s.d + "-" + s.l;
  return stdHTML({ label: C.name + ", home and away", key: "mcha:" + C.id, cls: "mc-ha-std", head: "Club", pin: "crest", nameW: 124,
    cols: [{ k: "hr", h: "Home", w: 72, a: "at home" }, { k: "hp", h: "Pts", b: true, w: 50, a: "points at home" }, { k: "ar", h: "Away", w: 72, a: "away" }, { k: "ap", h: "Pts", b: true, w: 50, a: "points away" }],
    rows: T.map(t => {
      const s = M.line(m.rows, t.key), nm = clTeam(t).name;
      return { pos: t.pos, crest: clPatch(t, 36), name: clE(nm), code: typeof clTeamCode === "function" ? clTeamCode(t) : "", me: t.key === fk, cls: t.key === fk ? "fol" : "", go: "clClubGo('" + C.id + "','" + clE(t.key) + "')",
        say: clE(nm) + ': at home ' + s.home.w + ' won, ' + s.home.d + ' drawn, ' + s.home.l + ' lost, ' + clPts(s.home.pts) + '; away ' + s.away.w + ' won, ' + s.away.d + ' drawn, ' + s.away.l + ' lost, ' + clPts(s.away.pts),
        vals: { hr: rec(s.home), hp: s.home.pts, ar: rec(s.away), ap: s.away.pts } };
    }) });
}
/* the biggest wins: the widest margins, then the most goals, then the latest; each opens its match */
function mcBigWinsHTML(C, m, n){
  const won = m.rows.filter(x => clPlayed(x) && x.ft[0] !== x.ft[1]).map(x => ({ x, g: Math.abs(x.ft[0] - x.ft[1]), t: x.ft[0] + x.ft[1] }))
    .sort((p, q) => q.g - p.g || q.t - p.t || q.x.ko - p.x.ko).slice(0, n || 5);
  if(!won.length) return "";
  return '<div class="mc-wins">' + won.map(({ x, g }) => {
    const hw = x.ft[0] > x.ft[1];
    return '<button class="mc-win" onclick="clMatchGo(\'' + C.id + '\',\'' + clE(x.id) + '\')"><span class="d">' + clE(mcShortDate(x.ko)) + '<small>' + clE(clRkLabel(clRk(x))) + '</small></span>' +
      '<span class="t"><span class="' + (hw ? "w" : "") + '">' + clE(clTeam(x.h).name) + '</span><i>' + x.ft[0] + '–' + x.ft[1] + '</i><span class="' + (hw ? "" : "w") + '">' + clE(clTeam(x.a).name) + '</span></span>' +
      '<span class="mg">+' + g + '</span></button>';
  }).join("") + '</div>';
}

/* THE CLUB PAGE'S MIDDLE: its position this season (the charts stream's line, with this competition's zones), this
   season against the league, its scorers and its absentees for the next match */
function mcClubMoreHTML(C, m, key, name, next){
  const pos = clChart("position", m, key, { zones: CL_ZONES[C.id] || null, fc: clKit(clTeam({ key, name })) });
  return (pos ? b4Sec("Position this season") + '<p class="mc-cap">Where they stood after each matchday, and the zones they moved through.</p><div class="mc-chart mcs-position">' + pos + '</div>' : "") +
    mcClubSeasonHTML(C, m, key, name) + mcClubLeadHTML(C, m, key, name) + mcClubAbsHTML(C, key, next && next[0]);
}
/* THIS SEASON, the club against the league's average, as the match page's mirror: the club's bar gold where it beats the
   average, each figure with its rank in the league */
const MC_VS = [["Goals scored per match", "gf", 2], ["Goals conceded per match", "ga", 2, true], ["Clean sheets", "cs", 0], ["Failed to score", "fts", 0, true],
  ["Points per match at home", "ppmHome", 2], ["Points per match away", "ppmAway", 2]];
function mcVsAvg(label, cv, av, o, i){
  const hi = Math.max(cv || 0, av || 0), wd = x => x == null || !(hi > 0) ? 0 : Math.max(4, x / hi * 100);
  const on = cv != null && av != null && Math.abs(cv - av) > 1e-9 && (cv - av) * (o.low ? -1 : 1) > 0 ? " on" : "";
  const f = (x, dp) => x == null ? "–" : x.toFixed(dp);
  return '<div class="mc-st" style="--i:' + i + '"><small>' + clE(label) + '</small>' +
    '<span class="v h' + on + '">' + f(cv, o.dp) + (o.rank ? '<em>' + ordinal(o.rank) + '</em>' : "") + '</span>' +
    '<span class="bar h' + on + '"><i style="width:' + wd(cv).toFixed(1) + '%"></i></span>' +
    '<span class="bar a avg"><i style="width:' + wd(av).toFixed(1) + '%"></i></span>' +
    '<span class="v a avg">' + f(av, Math.max(1, o.dp)) + '<em>avg</em></span></div>';
}
function mcClubSeasonHTML(C, m, key, name){
  const M = mcStats();
  if(!M) return "";
  const figs = m.figs || (m.figs = M.figures(m.rows)), f = figs[key];
  if(!f || !f.line.all.gp) return "";
  const all = Object.values(figs), cup = clCupStage(C.id);
  const avg = k => { const v = all.map(t => t.v[k]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  return b4Sec("This season") + '<div class="mc-key"><span>' + clPatch({ key, name }, 20) + clE(clTeam({ key, name }).code) + '</span><span>' + (cup ? "Average" : "League average") + '</span></div>' +
    '<div class="mc-mirror mc-vsavg" style="--hc:' + clKit(clTeam({ key, name })) + '">' + MC_VS.map(([lab, k, dp, low], i) => mcVsAvg(lab, f.v[k], avg(k), { dp, low, rank: f.rank[k] }, i)).join("") + '</div>' +
    '<p class="mc-fine">Small figures: the rank among ' + all.length + ' clubs. From ' + f.line.all.gp + ' ' + (cup ? "league stage" : "league") + ' match' + (f.line.all.gp === 1 ? "" : "es") + '.</p>';
}
/* ITS SCORERS: its players in the league's goals and assists lists, the most goals first; a tap opens the sheet */
function mcLeadersGo(comp){ clGo("comp", { comp, tab: "leaders", from: clV() }); }
function mcClubLeadHTML(C, m, key, name){
  const L = mcLeadNeed(C.id, m.season), title = b4Sec("Top scorers and assists");
  if(L === undefined) return title + '<div class="lgskel cl-skel-s"></div>';
  if(!L.goals && !L.assists) return "";
  const mine = {};
  ["goals", "assists"].forEach(kind => (L[kind] ? L[kind].rows : []).forEach((p, i) => {
    if((p.t === key || (!p.t && p.tn === name)) && !mine[p.n]) mine[p.n] = { p, kind, i };
  }));
  const list = Object.values(mine).sort((x, y) => (y.p.g | 0) - (x.p.g | 0) || (y.p.a | 0) - (x.p.a | 0) || (x.p.min | 0) - (y.p.min | 0)).slice(0, 5);
  const more = '<button class="b4btn quiet mc-more" onclick="mcLeadersGo(\'' + C.id + '\')">Full list ›</button>';
  if(!list.length) return title + '<p class="mc-none">None of their players is in the league\'s top twenty yet.</p>' + more;
  return title + '<div class="b4card cream mc-leadlist mc-clublead"><div class="mc-lrow hd" aria-hidden="true"><span>Player</span><span>MP</span><span>G</span><span>A</span></div>' +
    list.map(({ p, kind, i }) => '<button class="mc-lrow" onclick="mcPlayer(\'' + C.id + '\',\'' + kind + '\',' + i + ')" aria-label="' + clE(p.n) + ': ' + (p.g | 0) + ' goals, ' + (p.a | 0) + ' assists in ' + (p.mp | 0) + ' matches">' +
      '<span class="nm"><b>' + clE(p.n) + '</b><small>' + (p.min | 0) + ' min</small></span><span class="mp">' + (p.mp | 0) + '</span><span class="mc-fg">' + (p.g | 0) + '</span><span class="mc-fg a">' + (p.a | 0) + '</span></button>').join("") +
    '</div>' + more;
}
/* ITS ABSENTEES for the next match (014's pl_absences, public to read; the feed lists some twice): Out and Doubtful,
   the reason in plain words. Nothing stored for that match yet: no section */
function mcClubAbsHTML(C, key, x){
  if(!x) return "";
  const r = mcRow("abs:" + x.id, "pl_absences", "fixture_id", x.id, "rows,fetched_at");
  if(!r || !Array.isArray(r.rows)) return "";
  const seen = {}, mine = r.rows.filter(a => a && a.t === key && a.n && !seen[a.n + "|" + a.k] && (seen[a.n + "|" + a.k] = 1));
  const home = x.h.key === key, opp = home ? x.a : x.h, at = Date.parse(r.fetched_at) || 0;
  const head = b4Sec("Absentees") + '<p class="mc-cap">' + (home ? "v " : "at ") + clE(clTeam(opp).name) + ', ' + clE(mcShortDate(x.ko)) + (at ? " · updated " + mcAgo(at) : "") + '</p>';
  if(!mine.length) return head + '<p class="mc-none">No reported absentees</p>';
  const col = (k, title) => { const l = mine.filter(a => a.k === k);
    return l.length ? '<div class="mc-abscol ' + k + '"><b>' + title + '</b>' + l.map(a => '<span><i>' + clE(a.n) + '</i><small>' + clE(a.why || (k === "out" ? "Out" : "Doubtful")) + '</small></span>').join("") + '</div>' : ""; };
  return head + '<div class="b4card cream mc-abs">' + col("out", "Out") + col("doubtful", "Doubtful") + '</div>';
}
/* THE STORY LINE of the club's next match (§3.3), under it on the club page; before kick-off only */
function mcClubStoryHTML(C, m, x){
  if(!x || !mcStats() || /^(live|paused|postponed|cancelled|suspended)$/.test(clStr(x.st))) return "";
  return mcStoryHTML(m, x, clTeam(x.h), clTeam(x.a), mcH2hRows(x), C);
}

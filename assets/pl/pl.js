var CL = { cards: null, card: {}, leagues: null, table: {}, board: {}, teams: null, skew: 0, err: null,
loading: false, at: 0, i: {}, idWait: 0, asked: {}, mc: {}, mcErr: null, sup: {}, qt: {}, qtBusy: {}, tg: {}, tgBusy: {},
tableAt: {}, cardAt: {}, rounds: {}, qtp: {}, qtpOk: null,
fin: null, finOk: null, final: {}, since: {}, sinceAt: {}, rx: {}, rxOk: null };
const clSup = () => typeof SUP_SHOW !== "undefined" && SUP_SHOW;
const clSupporter = () => typeof isSupporter === "function" && isSupporter();
const CL_PEND = "ball4-pl-pend", CL_SEEN = "ball4-pl-seen";
const CL_QUICK = [[1, 0], [2, 0], [2, 1], [3, 1], [1, 1], [0, 0], [2, 2], [0, 1], [1, 2], [0, 2]];
const CL_SERIES = [
{ id: "week", name: "Card of the week", sub: "BALL's ten best: Eredivisie and Premier League" },
{ id: "DED", name: "Eredivisie", sub: "every round" },
{ id: "PL", name: "Premier League", sub: "every round" },
{ id: "CL", name: "Champions League", sub: "the league stage" },
{ id: "PD", name: "LaLiga", sub: "every round" },
{ id: "SA", name: "Serie A", sub: "every round" },
{ id: "BL1", name: "Bundesliga", sub: "every round" },
{ id: "FL1", name: "Ligue 1", sub: "every round" },
{ id: "NL2", name: "Eerste Divisie", sub: "every round" },
{ id: "BE1", name: "Belgian Pro League", sub: "every round" } ];
const clV = () => (typeof LEAGUE_VIEW !== "undefined" && LEAGUE_VIEW && LEAGUE_VIEW.cl) || { s: "home" };
const CL_SEGS = ["matches", "tables", "callit"];
const clOn = () => typeof LEAGUE_VIEW !== "undefined" && !!LEAGUE_VIEW && CL_SEGS.includes(LEAGUE_VIEW.seg);
const clNow = () => Date.now() + CL.skew;
const clStr = v => String(v == null ? "" : v);
const clE = v => esc(clStr(v));
const clPad = n => String(n).padStart(2, "0");
const CL_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const clDay = ms => { const d = new Date(ms); return CL_DAYS[d.getDay()] + " " + clPad(d.getHours()) + ":" + clPad(d.getMinutes()); };
const clTime = ms => { const d = new Date(ms); return clPad(d.getHours()) + ":" + clPad(d.getMinutes()); };
const clOpen = f => !!f && !!f.open && f.ko > clNow();
const clCode = c => clStr(c).slice(0, 3) + " " + clStr(c).slice(3);
function clOnce(key, ms){ const t = CL.asked[key] || 0; if(Date.now() - t < (ms || 30000)) return false; CL.asked[key] = Date.now(); return true; }
function clRedraw(){ if(clOn() && !/^(new|join|matches)$/.test(clV().s)) render(); }
function clKit(T){
if(typeof clubColours === "function") return clubColours(T).data;
const o = T.own || {}, c1 = clStr(o.c1 || "#2a4a36").toLowerCase();
return /^#(f[a-f0-9]){3}$/.test(c1) ? (o.c2 || "#2a4a36") : c1;
}
function clPair(H, A){
if(typeof clubPair === "function") return clubPair(H, A);
const one = T => { const d = clKit(T); return { data: d, glow: d, ink: clInk(d) }; };
return [one(H), one(A)];
}
function clInk(c){
const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(clStr(c));
if(!m) return "#fff";
return (parseInt(m[1], 16) * 299 + parseInt(m[2], 16) * 587 + parseInt(m[3], 16) * 114) / 1000 > 150 ? "#0b2416" : "#fff";
}
const clReduced = () => { try{ return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }catch(e){ return false; } };
const clF = id => ((CL.card[id] && CL.card[id].fixtures) || []).filter(f => f.in !== false);
const clOut = id => ((CL.card[id] && CL.card[id].fixtures) || []).filter(f => f.in === false);
function clOutNote(id){
const O = clOut(id);
if(!O.length) return "";
return '<p class="cl-sum cl-outline">' + (O.length === 1 ? "Moved out of this round: " : "Moved out of this round (" + O.length + "): ") +
O.slice(0, 3).map(f => clE(clTeam(f.home).name) + " v " + clE(clTeam(f.away).name) + (f.status === "postponed" ? " (postponed)" : " (now " + clDay(f.ko) + ")")).join(", ") +
(O.length > 3 ? " and " + (O.length - 3) + " more" : "") + '. Calls on ' + (O.length === 1 ? "it" : "them") + ' are void on this round: no points, for anyone.</p>';
}
const clArmX = k => (k && k.rules && +k.rules.armband) || 2;
const clPtsSay = (n, arm, x) => { n = +n || 0; x = +x || 2; return arm && n ? n + " ×" + x + " = " + n * x : String(n); };
function clStatusSay(f, k, darts){
if(!f) return null;
if(f.status === "cancelled" || f.status === "void") return "Called off · void, no points for anyone";
if(f.in === false) return "Moved out of this round · void here, no points for anyone";
if(f.status === "postponed"){
const to = k && k.card && +k.card.to;
return "Postponed · " + (to ? "your call counts if it's played by " + clMcDate(to) + "; any later and it's void" : "your call counts if it's played within this round's days; any later and it's void");
}
if(f.status === "suspended") return (darts ? "Stopped" : "Suspended") + " · waiting for the result";
return null;
}
function clLeft(ms, darts){
if(!isFinite(+ms) || ms === null || ms === "") return ["—", darts ? "Session starts in" : "Kick-off in"];
const s = Math.max(0, Math.floor((ms - clNow()) / 1000)), lab = darts ? "Session starts in" : "Kick-off in";
if(s >= 48 * 3600) return [Math.floor(s / 86400) + " days", lab];
if(s >= 3600) return [Math.floor(s / 3600) + "h " + clPad(Math.floor(s % 3600 / 60)) + "m", lab];
return [Math.max(1, Math.ceil(s / 60)) + " min", lab];
}
async function clRpc(fn, args){
const sb = sbClient(); if(!sb) throw new Error("no server");
const r = await sb.rpc(fn, args || {});
if(r.error) throw r.error;
const d = r.data || {};
if(d.server_now) CL.skew = d.server_now - Date.now();
return d;
}
function clTeamsLoad(){
if(CL.teams || CL.teamsAsked) return;
CL.teamsAsked = true;
try{ fetch("assets/pl/teams.json").then(r => r.json()).then(j => { CL.teams = (j && j.teams) || {}; clRedraw(); }).catch(() => { CL.teams = {}; }); }
catch(e){ CL.teams = {}; }
}
function clTeam(t){
const e = (CL.teams || {})[t && t.key] || null;
const name = clStr((e && e.n) || (t && t.name) || "?");
const own = e && e.s ? clubOf(e.s) : e && e.c ? e.c : null;
const code = clStr((own && own.code) || name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase());
return { name, code, slug: e && e.s ? e.s : null, own, key: clStr(t && t.key) };
}
const clTeamCode = t => { const T = clTeam(t); return clStr((T.own && T.own.code) || ""); };
function clPatch(t, px){
const T = clTeam(t);
const ident = T.own || (T.slug ? null : { name: T.name, code: T.code, c1: "#5a6470", c2: "#ffffff", p: "plain" });
const u = ident ? crestURL(T.slug || "pl|" + T.key, "patch", Math.round(px * 3), ident) : null;
if(u) return '<img class="cl-patch" src="' + u + '" alt="" style="width:' + px + 'px">';
if(T.slug && !T.own) clIdWait();
const c = ident || { c1: "#2a4a36", c2: "#F8F1DD" };
return '<span class="cl-patch cl-nop" style="width:' + px + 'px;height:' + Math.round(px * 1.15) + 'px;background:' + c.c1 + ';color:' + c.c2 +
';font-size:' + Math.round(px * .3) + 'px">' + clE(T.code) + '</span>';
}
function clIdWait(){
if(CL.idWait > 8 || CL.idWaitT) return;
CL.idWait++;
CL.idWaitT = setTimeout(() => { CL.idWaitT = null; if(typeof CLUBID !== "undefined" && CLUBID) clRedraw(); else clIdWait(); }, 700);
}
function clCrest(r, px){
if(r && r.club){ try{ return clubCrestSVG(r.club, px, { mini: true }); }catch(e){} }
const n = clStr(r && r.display_name).replace(/[^A-Za-z0-9 ]/g, "").trim().split(/\s+/).map(w => w[0] || "").join("").slice(0, 2).toUpperCase() || "?";
return '<span class="cl-init" style="width:' + px + 'px;height:' + px + 'px;font-size:' + Math.round(px * .4) + 'px">' + clE(n) + '</span>';
}
const clPend = () => { try{ return JSON.parse(localStorage.getItem(CL_PEND)) || {}; }catch(e){ return {}; } };
const clPendPut = p => { try{ localStorage.setItem(CL_PEND, JSON.stringify(p)); }catch(e){} };
function clMine(id){
const k = CL.card[id], m = (k && k.mine) || {}, p = clPend()[id] || {};
const calls = Object.assign({}, m.calls || {}, p.c || {});
return { calls, arm: p.a ? p.a.f : (m.armband == null ? null : m.armband), wait: Object.keys(p.c || {}).length + (p.a ? 1 : 0),
points: m.points || {}, total: m.total || null };
}
function clPut(id, fid, h, a){
const p = clPend(), c = p[id] || (p[id] = {});
c.c = c.c || {}; c.c[fid] = [h, a];
clPendPut(p); clFlushSoon();
}
let clFlushT = null, clFlushing = false;
function clFlushSoon(ms){ clearTimeout(clFlushT); clFlushT = setTimeout(() => { clFlush(); }, ms == null ? 600 : ms); }
const CL_SAVE_MAX = 30;
async function clFlush(){
if(clFlushing){ clFlushSoon(800); return false; }
const sb = sbClient(); if(!sb) return false;
clFlushing = true;
let all = true;
try{
const sent = clPend();
for(const id of Object.keys(sent)){
const c = sent[id], calls = Object.keys(c.c || {}).map(f => ({ f: +f, h: c.c[f][0], a: c.c[f][1] }));
if(!calls.length && !c.a){ clPendDrop(id, c); continue; }
for(let at = 0; at < Math.max(1, calls.length); at += CL_SAVE_MAX){
const part = calls.slice(at, at + CL_SAVE_MAX), arm = at === 0 ? c.a || null : null;
const partC = { c: {}, a: arm };
part.forEach(x => { partC.c[x.f] = [x.h, x.a]; });
let d;
try{
const r = await sb.rpc("pl_save_calls", { p_card: +id, p_calls: part, p_armband: arm });
if(r.error){ all = false; break; }
d = r.data || {};
}catch(e){ all = false; break; }
if(d.server_now) CL.skew = d.server_now - Date.now();
if(!d.ok){
all = false;
if(d.code === "found_club") clFoundClub();
else if(d.code === "not_found" || d.code === "bad") clPendDrop(id, c);
break;
}
const k = CL.card[id], late = (d.locked || []).map(Number);
if(k){
k.mine = k.mine || {}; k.mine.calls = k.mine.calls || {};
part.forEach(x => { if(!late.includes(x.f)) k.mine.calls[x.f] = [x.h, x.a]; });
if(arm){
if(d.armband === "on") k.mine.armband = arm.f;
else if(d.armband === "off") k.mine.armband = null;
}
}
if(late.length) clLate(id, late);
if(arm && d.armband && d.armband !== "on" && d.armband !== "off") clArmSaid(d.armband);
clPendDrop(id, partC);
}
}
}finally{ clFlushing = false; }
clRedraw();
return all;
}
function clPendDrop(id, sentC){
const p = clPend(), c = p[id];
if(!c) return;
Object.keys(sentC.c || {}).forEach(f => { const now = c.c && c.c[f], was = sentC.c[f]; if(now && now[0] === was[0] && now[1] === was[1]) delete c.c[f]; });
if(sentC.a && c.a && c.a.f === sentC.a.f) delete c.a;
if(!Object.keys(c.c || {}).length && !c.a) delete p[id];
clPendPut(p);
}
function clLate(id, late){
const F = (CL.card[id] && CL.card[id].fixtures) || [];
const f = F.find(x => late.includes(+x.id));
const darts = F.some(clDF);
if(late.length === 1 && f) toast("Too late for " + clTeam(f.home).name + " v " + clTeam(f.away).name + (darts ? ": its session has started." : ": it has kicked off."), true);
else toast("Too late for " + late.length + " matches: " + (darts ? "their session has started." : "they have kicked off."), true);
late.forEach(fid => { const x = F.find(y => +y.id === fid); if(x) x.open = false; });
}
function clArmSaid(code){
toast(({ played: "The armband stays where it is: that match has kicked off.",
locked: "Too late for the armband there: that match has kicked off.",
needs_quiz: "Play the Round quiz first to unlock the armband." })[code] || "The armband didn't move.", true);
}
let clClubAsked = 0;
function clFoundClub(){
if(Date.now() - clClubAsked < 60000) return;
clClubAsked = Date.now();
sheet('<h2>Save your progress to keep calling</h2><p class="pgsheetp">Guests call three rounds. Save your progress (it takes a minute) and ' +
'your calls go in the table, with your crest next to them. What you called is kept on this phone until then.</p>' +
'<button class="bigbtn" onclick="closeSheet();openFyc()">Save your progress</button><button class="acnot" onclick="closeSheet()">Later</button>');
}
function clStripSave(){
try{
const c = (CL.leagues || []).length ? clTop() : null;
if(!c){ localStorage.removeItem("ball4-pl-strip"); return; }
const lg = (CL.leagues || []).find(l => l.series === c.series) || CL.leagues[0];
localStorage.setItem("ball4-pl-strip", JSON.stringify({ at: Date.now(), label: c.label, matches: c.matches | 0, called: c.called | 0, open: c.open | 0, lock: c.next_lock || null,
lg: lg && lg.code ? { code: lg.code, name: lg.name } : null, qz: typeof clQzStrip === "function" && !clDartsCard(c) ? clQzStrip(c) : null }));
}catch(e){}
}
async function clLoad(force){
clTeamsLoad();
if(CL.loading) return;
if(!force && CL.cards && Date.now() - CL.at < 30000) return;
CL.loading = true; CL.err = null;
try{
const [a, b] = await Promise.all([clRpc("pl_my_cards"), clRpc("pl_my_leagues")]);
if(!a.ok || !b.ok) throw new Error("not ok");
CL.cards = a.cards || []; CL.leagues = b.leagues || []; CL.at = Date.now();
clStripSave();
clChampLoad(); clBrLoad(); clAdminCheck();
clFinLoad(); clSinceLoad();
const top = clTop(), also = (CL.cards || []).filter(c => c !== top && !c.next && c.status === "live").slice(0, 2);
for(const c of (top ? [top] : []).concat(also)){
await clLoadCard(c.card, true);
const lg = CL.leagues.find(l => l.series === c.series);
if(lg) await clLoadBoard(lg.id, c.card, true);
}
}catch(e){ CL.err = "Not available right now."; }
CL.loading = false;
clFlush();
clRedraw();
}
async function clLoadCard(id, quiet){
try{ const d = await clRpc("pl_card", { p_card: +id }); if(d.ok){ CL.card[id] = d; CL.cardAt[id] = Date.now(); } else if(!quiet) CL.err = "That round isn't there any more."; }
catch(e){ if(!quiet) CL.err = "Not available right now."; }
if(!quiet) clRedraw();
}
async function clLoadBoard(league, card, quiet){
try{ const d = await clRpc("pl_card_board", { p_league: league, p_card: +card }); if(d.ok){ d.at = Date.now(); CL.board[league + ":" + card] = d; } }catch(e){}
if(!quiet) clRedraw();
}
async function clLoadTable(league){
const had = !!CL.table[league];
try{ const d = await clRpc("pl_league_table", { p_league: league }); if(d.ok && d.league){ CL.table[league] = d; CL.tableAt[league] = Date.now(); clSinceTake(league); } else if(!d.ok) CL.err = "You're not in that league any more."; }
catch(e){ if(!had) CL.err = "Not available right now."; }
if(clSup() && CL.table[league]){
try{ const d = await clRpc("pl_league_supporters", { p_league: league }); if(d.ok){ const m = {}; (d.users || []).forEach(u => { m[u] = 1; }); CL.sup[league] = m; } }catch(e){}
}
clRedraw();
}
const CL_STALE = 60000;
function clWake(){
try{ if(typeof document !== "undefined" && document.visibilityState && document.visibilityState !== "visible") return; }catch(e){}
CL.at = 0; CL.tableAt = {}; CL.cardAt = {}; CL.sinceAt = {};
Object.keys(CL.final || {}).forEach(k => { CL.final[k].at = 0; }); Object.keys(CL.rx || {}).forEach(k => { CL.rx[k].at = 0; });
Object.keys(CL.board).forEach(k => { if(CL.board[k]) CL.board[k].at = 0; });
Object.keys(CL.qt).forEach(k => { CL.qt[k].at = 0; }); Object.keys(CL.tg).forEach(k => { CL.tg[k].at = 0; });
Object.keys(CL.asked).forEach(k => { if(/^(champ|br|cb:|bb:|table:|board:|card:|rounds:|qtp:|fin|final:|since:)/.test(k)) delete CL.asked[k]; });
if(typeof LEAGUE_VIEW === "undefined" || !LEAGUE_VIEW || !clOn() || clBlocked()) return;
const v = clV();
if(v.s === "table") clLoadTable(v.league);
else if((v.s === "card" || v.s === "calls") && v.card){ clLoadCard(v.card, true).then(clRedraw); const lg = clLgOf(CL.card[v.card]); if(lg) clLoadBoard(lg.id, v.card); }
else if(v.s === "friend"){ clLoadTable(v.league); clFrLoad(v, true); }
else if(v.s === "reveal") clLoadBoard(v.league, v.card);
else if(v.s === "final") clFinLeague(v.league, true);
else if(!v.s || v.s === "home") clLoad(true);
else clRedraw();
}
try{ document.addEventListener("visibilitychange", () => clWake()); }catch(e){}
const clLgOf = k => k && k.card ? (CL.leagues || []).find(l => l.series === k.card.series) || null : null;
function clTop(){
const c = (CL.cards || []).slice();
const open = c.filter(x => x.open > 0 && x.next_lock).sort((a, b) => a.next_lock - b.next_lock);
return open[0] || c[0] || null;
}
function clGo(s, o){
audio();
if(!LEAGUE_VIEW) return;
LEAGUE_VIEW.cl = Object.assign({ s }, o || {});
CL.err = null;
render();
try{ window.scrollTo(0, 0); }catch(e){}
}
function clBack(){
audio();
const v = clV();
LEAGUE_VIEW.cl = v.from || null;
CL.err = null;
render();
}
function clHomeGo(){ audio(); LEAGUE_VIEW.cl = null; render(); clLoad(true); }
function clOpenCard(id){ clGo("card", { card: id, from: null }); if(!CL.card[id]) clLoadCard(id); }
function clRender(st){
b6Paper(true);
clTeamsLoad();
clFilledGo();
clDeepTake();
const v = clV();
const page = { card: clCardPage, calls: clCallsPage, new: clNewPage, invite: clInvitePage, join: clJoinPage,
table: clTablePage, reveal: clRevealPage, comp: clCompPage, club: clClubPage, match: clMatchPage, matches: clMatchesPage, quiz: x => clQzPage(x),
champ: clChampPage, brk: clBrPage, dadmin: clDAdminPage, friend: clFrPage, qtfr: clQtFrPage, final: clFinalPage }[v.s];
st.innerHTML = page ? page(v) : mcHub();
clTickOn();
}
function clBlocked(){
const a = acct();
if(typeof ACCT !== "undefined" && !ACCT.ready) return "connecting";
if(a.signedIn) return a.server ? "" : "offline";
if(typeof navigator !== "undefined" && navigator.onLine === false) return "offline";
return a.signedOut ? "signedout" : "guest";
}
const clWant = () => { try{ return typeof LEAGUE_VIEW !== "undefined" && LEAGUE_VIEW && LEAGUE_VIEW.want ? clStr(LEAGUE_VIEW.want) : ""; }catch(e){ return ""; } };
const clWantDarts = () => { const w = clWant(); return w === "darts" || clDarts(w) || w.indexOf("darts-") === 0; };
function clGuestHTML(){
const code = clStr(acctLocal().join), lname = code ? clStr(acctLocal().joinName).trim().slice(0, 30) : "";
if(!code && clWantDarts()) return '<div class="b4card dark cl-next cl-guest cl-gdarts"><span class="cl-kick">Call It · the World Darts Championship</span><h2>Call the sets</h2>' +
'<p class="cl-when">Every match at Alexandra Palace, 11 Dec to 3 Jan: call the sets of each one before its session starts, pick your champion and fill the last 32. Beat your mates.</p>' +
b4Btn(CL.starting ? "Starting…" : "Start calling ›", "clGuestStart()") + b4Btn("Join with a code", "clGuestStart('join')", "dark") +
'<p class="cl-guestnote">You play as a guest, no email needed. Save your progress any time and your calls come with you.</p></div>';
return '<div class="b4card dark cl-next cl-guest"><span class="cl-kick">Call It · the prediction league</span><h2>Call the scores</h2>' +
'<p class="cl-when">' + (code ? (lname ? "You've been invited to " + clE(lname) + " (code " + clE(clCode(code)) + ")." : "You've been invited to a league (code " + clE(clCode(code)) + ").") + " Start calling and you're in."
: "Ten matches every weekend from the Eredivisie and the Premier League. Call the scores, beat your mates, climb the table.") + '</p>' +
b4Btn(CL.starting ? "Starting…" : "Start calling ›", "clGuestStart()") +
(code ? "" : b4Btn("Join with a code", "clGuestStart('join')", "dark")) +
'<p class="cl-guestnote">You play as a guest for three rounds, no email needed. Save your progress any time and your calls come with you.</p></div>';
}
async function clGuestStart(next){
audio();
if(CL.starting) return;
const c = sbClient();
if(!c || !c.auth) return toast("Not available right now. Check the connection and try again.", true);
CL.starting = true; render();
try{
if(!acct().signedIn){
const r = await c.auth.signInAnonymously();
if(r.error) throw r.error;
ACCT.session = r.data ? r.data.session : null;
}
const p = await c.rpc("ensure_profile");
if(p.error || !p.data || !p.data.ok) throw p.error || new Error("no profile");
ACCT.server = true; acctTake(p.data.profile);
}catch(e){ CL.starting = false; render(); return toast("Couldn't start right now. Check the connection and try again.", true); }
CL.starting = false; CL.cards = null; CL.at = 0;
if(acctLocal().join){ acctJoinPending(); return; }
if(next === "join") return clGo("join");
render();
if(next === "fill" && LEAGUE_VIEW && LEAGUE_VIEW.fill) clNeedName();
}
function clHub(body){
const seg = typeof LEAGUE_VIEW !== "undefined" && LEAGUE_VIEW ? LEAGUE_VIEW.seg : "callit";
return '<div class="b6 step lgpage brandglow clhub mchub mcseg-' + clE(seg) + '"><div class="b6band"></div><div class="b6body">' +
(typeof hdPage === "function" ? hdPage("Match Centre") : '<div class="lghead"><h1 class="lgh1">Match Centre</h1></div>') +
'<span class="lgsub">Your leagues, your mates\' calls, every table.</span>' +
lgSegHTML() + (seg === "tables" ? mchChipsHTML() : "") + body + '</div></div>';
}
function clHome(){
const why = clBlocked();
if(why === "connecting") return clHub('<div class="lgskel"></div>');
if(clFillShow(why)) return clHub(clFillHTML(LEAGUE_VIEW.fill, why));
if(why === "offline") return clHub(clWantDarts() ? '<div class="lgempty"><b>The Worlds’ calls need the internet</b><span>The darts matches, the sets you called and the tables live on the server, so they are not available right now. DART’s quiz and games work offline.</span></div>'
: '<div class="lgempty"><b>Predictions need the internet</b><span>The rounds and the tables live on the server, so they are not available right now.</span></div>');
if(why === "signedout") return clHub(fycTrial() ? fycCardHTML("league") : acctSaveHTML(false));
if(why === "guest") return clHub(clGuestHTML());
if(!CL.cards){
if(!CL.loading && !CL.err) clLoad();
return clHub(CL.err ? '<div class="lgempty"><b>' + clE(CL.err) + '</b><span>Check the connection and try again.</span><button class="b4btn dark" onclick="clLoad(true)">Try again</button></div>' : '<div class="lgskel"></div>');
}
if(Date.now() - CL.at > 60000 && !CL.loading) clLoad();
const t = clTop();
return clHub(clFinalHTML() + clSinceHTML() + clRevealBanner() + clNextCard() + (t ? clQzHTML(t.card) : "") + clChampHTML() + clBrHTML() + clOtherCards() + clLeaguesHTML() + clAdminRowHTML());
}
let CL_QZ = 0;
function clQzHTML(id){
if(clKD(CL.card[id]) || clDartsCard((CL.cards || []).find(c => +c.card === +id))) return "";
if(typeof clQzCard === "function") return clQzCard(id);
if(!CL_QZ){
CL_QZ = 1;
try{ const s = document.createElement("script"); s.src = "assets/pl/pl-quiz.js"; s.onload = () => { clStripSave(); clRedraw(); }; s.onerror = () => { CL_QZ = 0; }; document.head.appendChild(s); }
catch(e){ CL_QZ = 0; }
}
return "";
}
function clNextCard(){
const t = clTop();
if(!t) return '<div class="b4card dark cl-next cl-none"><span class="cl-kick">No round to call right now</span>' +
'<p class="cl-when">The next round opens as soon as its matches are set. Start a league with your mates in the meantime.</p></div>';
const k = CL.card[t.card], F = k ? clF(t.card) : [], mine = clMine(t.card), darts = clDartsCard(t);
const called = k ? F.filter(f => mine.calls[f.id]).length : t.called, n = k ? F.length : t.matches;
if(darts && !n) return clDartsWaitHTML(t);
const open = k ? F.filter(clOpen).length : t.open;
const first = k ? F.filter(clOpen).map(f => f.ko).sort((a, b) => a - b)[0] : t.next_lock;
const left = first ? clLeft(first, darts) : null, all = called >= n && n > 0;
const armF = mine.arm != null && k ? F.find(f => String(f.id) === String(mine.arm)) : null;
const pips = '<div class="cl-pips' + (n > 20 ? " many" : "") + '" aria-hidden="true">' + (k ? F : Array.from({ length: n }, (x, j) => ({ id: "x" + j }))).map((f, j) =>
'<span class="' + [(k ? mine.calls[f.id] : j < called) ? "on" : "", armF && f.id === armF.id ? "pa" : ""].filter(Boolean).join(" ") + '"></span>').join("") + '</div>';
const board = clBoardFor(t);
return '<div class="b4card dark cl-next">' +
'<div class="cl-top"><div><span class="cl-kick">' + clE(t.label) + ' · ' + clE(clSeriesName(t.series, t.series_name)) + '</span>' +
'<h2>' + (open ? (all ? "All called" : "Call it") : "Locked") + '</h2>' +
'<p class="cl-when">' + (first ? (all ? "See you at " : darts ? "First session " : "First kick-off ") + clDay(first) : darts ? "Every session has started" : "Every match has kicked off") + '</p></div>' +
(left && open ? '<div class="cl-cd"><small>' + left[1] + '</small><b data-cl-until="' + first + '">' + left[0] + '</b></div>' : "") + '</div>' +
pips + '<div class="cl-prog"><span><b>' + called + ' of ' + n + '</b> called</span>' +
(armF ? '<span>Armband on ' + clE(clTeam(armF.home).name) + ' – ' + clE(clTeam(armF.away).name) + '</span>' : "") + '</div>' +
(mine.wait ? '<p class="cl-wait">Not sent yet: ' + mine.wait + ' change' + (mine.wait === 1 ? "" : "s") + '. They go as soon as BALL reaches the server.</p>' : "") +
board +
(open ? b4Btn(all ? "Check your calls ›" : "Call " + clE(clCardTitle(t)[0]) + " ›", all ? "clGo('calls',{card:" + t.card + "})" : "clOpenCard(" + t.card + ")") :
b4Btn("See the round ›", "clOpenCard(" + t.card + ")", "dark")) + '</div>';
}
function clBoardFor(t){
const lg = (CL.leagues || []).find(l => l.series === t.series), b = lg && CL.board[lg.id + ":" + t.card];
if(!b || !b.members || b.members.length < 2) return "";
const n = clF(t.card).length || t.matches || 1, mates = b.members.filter(m => !m.me);
const done = mates.filter(m => m.called >= n), not = mates.filter(m => !m.called);
const crests = mates.slice(0, 6).map(m => '<span class="' + (m.called >= n ? "done" : m.called ? "some" : "wait") + '">' + clCrest(m, 30) + '</span>').join("");
const say = done.length === mates.length ? "Everyone in " + clE(lg.name) + " has called."
: '<b>' + done.length + ' mate' + (done.length === 1 ? " is" : "s are") + ' done.</b>' +
(not.length ? ' ' + not.slice(0, 2).map(m => clE(m.display_name)).join(" and ") + (not.length > 2 ? " and " + (not.length - 2) + " more" : "") + (not.length === 1 ? " hasn't" : " haven't") + ' started.' : "");
return '<div class="cl-crew"><div class="cl-cs">' + crests + '</div><small>' + say + '</small></div>';
}
function clOtherCards(){
const t = clTop(), rest = (CL.cards || []).filter(c => !t || c.card !== t.card);
if(!rest.length) return "";
return rest.map(c => {
const toCall = c.open > 0 ? Math.max(0, Math.min(c.open, c.matches - c.called)) : 0;
if(clDartsCard(c) && !(c.matches > 0)) return '<button class="cl-lrow" onclick="clChampGo()"><span class="cl-pos cl-dark">' + clDartsIco() + '</span>' +
'<span class="m"><b>' + clE(clSeriesName(c.series, c.series_name)) + '</b><small>' + clE(c.label) + ' · the matches go on as the round before is played</small></span>' +
'<span class="st"><span class="cl-tag ghost">Soon</span></span><span class="chev">›</span></button>';
const now = !c.next && (CL.cards || []).some(x => x.next && x.series === c.series);
return '<button class="cl-lrow" onclick="clOpenCard(' + c.card + ')"><span class="cl-pos cl-dark"><b>' + c.called + '</b><small>of ' + c.matches + '</small></span>' +
'<span class="m"><b>' + clE(clSeriesName(c.series, c.series_name)) + '</b><small>' + clE(c.label) + (c.next ? ' · next round' : now ? ' · still being played' : "") +
(c.next_lock ? ' · locks ' + clDay(c.next_lock) : now ? "" : ' · locked') + '</small></span>' +
'<span class="st">' + (toCall ? '<span class="cl-tag red">' + toCall + ' to call</span>' : '<span class="cl-tag ghost">' + (c.open ? "Done" : "Locked") + '</span>') + '</span><span class="chev">›</span></button>';
}).join("");
}
function clLeaguesHTML(){
const L = CL.leagues || [];
const btns = '<div class="cl-two">' + b4Btn("New league", "clNew()", "dark") + b4Btn("Join with code", "clGo('join')", "dark") + '</div>';
if(!L.length) return b4Sec("Your leagues") +
'<div class="b4card cream cl-empty"><b>Call the scores with your mates</b><span>A league is your group: everyone calls the same round, ' +
'and the table moves after every match. Start one and share the code, or join theirs.</span></div>' + btns;
return b4Sec("Your leagues") + L.map(l => {
const cs = (CL.cards || []).filter(x => x.series === l.series), c = cs[0];
const toCall = cs.reduce((n, x) => n + (x.open > 0 ? Math.max(0, Math.min(x.open, x.matches - x.called)) : 0), 0);
const pos = l.pos ? ordinal(l.pos) : "–", m = pos.match(/^(\d+)(\D*)$/);
return '<button class="cl-lrow" onclick="clGo(\'table\',{league:\'' + l.id + '\'})"><span class="cl-pos"><b>' + (m ? m[1] + '<sup>' + m[2] + '</sup>' : pos) + '</b><small>of ' + l.members + '</small></span>' +
'<span class="m"><b>' + clE(l.name) + '</b><small>' + clE(l.series_name) + ' · ' + (l.pts || 0) + ' pts</small></span>' +
'<span class="st">' + (toCall ? '<span class="cl-tag red">' + toCall + ' to call</span>' : clFinOf(l.id) ? '<span class="cl-tag ghost">Final</span>' : c && c.called ? '<span class="cl-tag ghost">Done</span>' : "") + '</span><span class="chev">›</span></button>';
}).join("") + btns;
}
function clFirstOpen(F, mine){
const j = F.findIndex(f => clOpen(f) && !mine.calls[f.id]);
if(j >= 0) return j;
const o = F.findIndex(clOpen);
return o >= 0 ? o : 0;
}
function clCardPage(v){
const id = v.card, k = CL.card[id];
if(!k){
if(!CL.err && clOnce("card:" + id, 10000)) clLoadCard(id);
return b4Page({ title: "Call it", ctx: CL.err || "Loading the round…", back: "clBack()", cls: "clpage", body: CL.err ? "" : '<div class="lgskel"></div>' });
}
if(Date.now() - (CL.cardAt[id] || 0) > CL_STALE && clOnce("card:" + id, 15000)) clLoadCard(id, true).then(clRedraw);
const F = clF(id), n = F.length, mine = clMine(id);
if(!n && clKD(k)){ if(!CL.champ) clChampLoad(); return clChampPage(v); }
const tt = clCardTitle(k.card);
if(!n) return b4Page({ title: tt[0], ctx: tt[1] + clSeriesName(k.card.series, k.card.series_name), back: "clBack()", cls: "clpage",
body: '<div class="lgempty"><b>No matches on this round yet</b><span>They are added as soon as the fixtures are set.</span></div>' + clOutNote(id) });
let i = CL.i[id];
if(i == null || i >= n) i = CL.i[id] = clFirstOpen(F, mine);
const f = F[i], called = F.filter(x => mine.calls[x.id]).length;
const byDay = n > 12, dayOf = x => new Date(x.ko).toDateString();
const jump = '<div class="cl-jump' + (byDay ? " days" : "") + '" role="group" aria-label="Matches">' + F.map((x, j) =>
(byDay && (j === 0 || dayOf(F[j - 1]) !== dayOf(x)) ? '<span class="cl-jday" aria-hidden="true">' + CL_DAYS[new Date(x.ko).getDay()] + '</span>' : "") +
'<button class="' + [mine.calls[x.id] ? "done" : "", j === i ? "cur" : "", String(mine.arm) === String(x.id) ? "ab" : "", clOpen(x) ? "" : "lk"].filter(Boolean).join(" ") +
'" onclick="clAt(' + j + ')" aria-label="Match ' + (j + 1) + (mine.calls[x.id] ? ", called" : "") + '">' + (j + 1) + '</button>').join("") + '</div>';
return b4Page({ title: tt[0], ctx: tt[1] + clSeriesName(k.card.series, k.card.series_name) + " · " + called + " of " + n + " called", back: "clBack()", cls: "clpage",
body: jump + clMatchHTML(k, f, i, n, mine) + (clOpen(f) ? clQuickHTML(f, mine, k) : clDoneHTML(k, f, mine)) + clOutNote(id) });
}
function clRead(H, A, c){
if(!c) return "No call yet. Tap a score below, or set the numbers.";
const s = '<b>' + c[0] + ' – ' + c[1] + '</b>';
return c[0] > c[1] ? clE(H) + ' win it, ' + s : c[0] < c[1] ? clE(A) + ' win it, ' + s : 'A draw, ' + s;
}
function clMatchHTML(k, f, i, n, mine){
if(clDF(f)) return clDartsMatchHTML(k, f, i, n, mine);
const H = clTeam(f.home), A = clTeam(f.away), c = mine.calls[f.id], open = clOpen(f);
const tag = f.top ? '<span class="cl-tag gold">Top match</span>' : String(mine.arm) === String(f.id) ? '<span class="cl-tag gold">Armband ×2</span>' : "";
const d = new Date(f.ko), fin = f.ft && (f.status === "finished" || f.status === "awarded");
const when = fin ? '<span class="cl-vsx sc">' + f.ft[0] + '–' + f.ft[1] + '</span>' : f.status === "live" || f.status === "paused" ? '<span class="cl-vsx live">Live</span>'
: '<span class="cl-vsx">' + clTime(f.ko) + '</span>';
const head = '<div class="cl-meta"><span>' + CL_DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + CL_MONTHS[d.getMonth()] + ' · Match ' + (i + 1) + ' of ' + n + '</span>' + tag + '</div>' +
'<div class="cl-vs"><div class="cl-side">' + clPatch(f.home, 56) + '<b>' + clE(H.name) + '</b>' + clMcSide(f.comp, f.home) + '</div>' + when +
'<div class="cl-side">' + clPatch(f.away, 56) + '<b>' + clE(A.name) + '</b>' + clMcSide(f.comp, f.away) + '</div></div>';
const cc = clPair(H, A), tint = ' style="--hc:' + cc[0].data + ';--ac:' + cc[1].data + ';--hg:' + cc[0].glow + ';--ag:' + cc[1].glow + '"';
if(!open){
const p = mine.points[f.id], ft = f.ft, arm = String(mine.arm) === String(f.id);
return '<div class="b4card dark cl-pick cl-lock"' + tint + '>' + head +
'<div class="cl-locked">' + (clStatusSay(f, k) ||
(ft ? (f.status === "finished" || f.status === "awarded" ? "Full time " : "Now ") + ft[0] + " – " + ft[1] + (f.min && f.status !== "finished" ? " · " + f.min + "'" : "")
: "Locked · kicked off " + clTime(f.ko))) + '</div>' +
'<div class="cl-mycall">' + (c ? 'Your call <b>' + c[0] + ' – ' + c[1] + '</b>' : 'No call') + (p ? ' · <b>' + (p[0] > 0 ? "+" : "") + clPtsSay(p[0], arm, clArmX(k)) + '</b> pts' : "") + '</div></div>';
}
const w = c || null, dig = (side, val) => {
const x = val == null ? null : val;
return '<div class="cl-wheel"><button onclick="clBump(\'' + side + '\',1)" aria-label="' + clE(side === "h" ? H.name : A.name) + ' goals: ' + (x == null ? "none" : x) + ', more">▲</button>' +
'<div class="cl-digit' + (x == null ? " unset" : "") + '"' + (x == null ? "" : ' data-p="' + (x + 1) + '" data-n="' + (x > 0 ? x - 1 : "") + '"') + '><b>' + (x == null ? "–" : x) + '</b></div>' +
'<button onclick="clBump(\'' + side + '\',-1)" aria-label="' + clE(side === "h" ? H.name : A.name) + ' goals, fewer">▼</button></div>';
};
return '<div class="b4card dark cl-pick"' + tint + '>' + head +
'<div class="cl-wheels">' + dig("h", w ? w[0] : null) + '<span class="cl-dash">–</span>' + dig("a", w ? w[1] : null) + '</div>' +
'<div class="cl-read" aria-live="polite">' + clRead(H.name, A.name, w) + '</div></div>';
}
function clQuickHTML(f, mine, k){
if(clDF(f)) return clDartsActHTML(f, mine, k);
const c = mine.calls[f.id], armOn = !!(k.rules && k.rules.armband), here = String(mine.arm) === String(f.id);
const armF = !here && mine.arm != null ? (k.fixtures || []).find(x => String(x.id) === String(mine.arm)) : null;
const grid = '<div class="cl-qlab"><span>Quick call · tap and it moves on</span></div><div class="cl-qgrid">' + CL_QUICK.map(q =>
'<button class="' + (c && c[0] === q[0] && c[1] === q[1] ? "sel" : "") + '" onclick="clQuick(' + q[0] + ',' + q[1] + ')">' + q[0] + '–' + q[1] + '</button>').join("") + '</div>';
const pill = c ? b4Btn("Call it " + c[0] + "–" + c[1] + " ›", "clNext()") : b4Btn("Next match ›", "clNext()", "dark");
const arm = armOn ? '<button class="cl-arm' + (here ? " on" : "") + '" onclick="clArm()" aria-pressed="' + here + '" aria-label="Armband, doubles this match"><span class="cl-c">C</span><small>×' + k.rules.armband + '</small></button>' : "";
const note = !armOn ? "" : '<p class="cl-armnote">' + (here ? "<b>Armband</b> on this match: its points count double. Tap C to take it off."
: armF ? "<b>Armband:</b> on " + clE(clTeam(armF.home).name) + " – " + clE(clTeam(armF.away).name) + "." + (clOpen(armF) ? " Tap C to move it here." : " That match has kicked off, so it stays.")
: "<b>Armband:</b> one match per round counts double. Tap C to put it here.") + '</p>';
return grid + '<div class="cl-act">' + arm + pill + '</div>' + note + clWaitNote(mine) + clCardShareBtn(k);
}
const clCardShareBtn = k => '<button class="b4btn quiet cl-sharecard" onclick="clCardShare(' + k.card.id + ')">Share the card</button>';
function clDoneHTML(k, f, mine){
const lg = (CL.leagues || []).find(l => l.series === k.card.series);
return (lg ? b4Btn("See what your league called ›", "clReveal('" + lg.id + "'," + k.card.id + "," + f.id + ")") : "") +
'<div class="cl-two">' + b4Btn("‹ Match", "clStep(-1)", "dark") + b4Btn("Match ›", "clStep(1)", "dark") + '</div>' + clWaitNote(mine) + clCardShareBtn(k);
}
function clWaitNote(mine){
return mine.wait ? '<p class="cl-wait">Saved on this phone, not sent yet. It goes as soon as BALL reaches the server.</p>' : "";
}
const clMoreNote = k => k && k.card && k.card.more > 0
? '<p class="cl-sum cl-moreline">And ' + (k.card.more | 0) + ' more this week: a card holds the first ' + CL_CARD_MAX + '.</p>' : "";
function clAt(j){ audio(); const id = clV().card; CL.i[id] = j; render(); }
function clStep(d){ audio(); const id = clV().card, n = clF(id).length; CL.i[id] = Math.max(0, Math.min(n - 1, (CL.i[id] || 0) + d)); render(); }
function clCur(){ const id = clV().card, F = clF(id), f = F[CL.i[id] || 0]; return { id, F, f }; }
function clBump(side, d){
audio();
const { id, f } = clCur();
if(!clOpen(f)) return;
const c = (clMine(id).calls[f.id] || [0, 0]).slice(), j = side === "h" ? 0 : 1;
c[j] = Math.max(0, Math.min(20, c[j] + d));
clPut(id, f.id, c[0], c[1]);
render();
}
let clNextT = null;
function clQuick(h, a){
audio(); try{ buzz(12); }catch(e){}
const { id, f } = clCur(), i = CL.i[id] || 0;
if(!clOpen(f)) return;
clPut(id, f.id, h, a);
render();
clearTimeout(clNextT);
clNextT = setTimeout(() => { const v = clV(); if(v.s === "card" && v.card === id && (CL.i[id] || 0) === i) clNext(true); }, 260);
}
function clNext(quiet){
if(!quiet) audio();
const { id, F } = clCur(), mine = clMine(id), i = CL.i[id] || 0;
let j = F.findIndex((x, n) => n > i && clOpen(x) && !mine.calls[x.id]);
if(j < 0) j = F.findIndex(x => clOpen(x) && !mine.calls[x.id]);
if(j < 0 || j === i){ LEAGUE_VIEW.cl = { s: "calls", card: id, from: clV() }; render(); try{ window.scrollTo(0, 0); }catch(e){} return; }
CL.i[id] = j; render();
}
function clArm(){
audio();
const { id, f } = clCur(), k = CL.card[id];
if(!clOpen(f) || !(k.rules && k.rules.armband)) return;
const mine = clMine(id), cur = mine.arm != null ? (k.fixtures || []).find(x => String(x.id) === String(mine.arm)) : null;
if(cur && String(cur.id) !== String(f.id) && !clOpen(cur)) return clArmSaid("played");
const p = clPend(), c = p[id] || (p[id] = {});
c.a = { f: String(mine.arm) === String(f.id) ? null : f.id };
clPendPut(p); clFlushSoon();
try{ buzz(12); }catch(e){}
render();
}
function clCallsPage(v){
const id = v.card, k = CL.card[id];
if(!k){
if(!CL.err && clOnce("card:" + id, 10000)) clLoadCard(id);
return b4Page({ title: "Your calls", ctx: CL.err || "Loading…", back: "clBack()", cls: "clpage", body: CL.err ? "" : '<div class="lgskel"></div>' });
}
const F = clF(id), mine = clMine(id), called = F.filter(f => mine.calls[f.id]).length, open = F.filter(clOpen).length;
const byDay = F.length > 12, dayOf = f => new Date(f.ko).toDateString();
const rows = F.map((f, j) => {
const c = mine.calls[f.id], arm = String(mine.arm) === String(f.id), H = clTeam(f.home), A = clTeam(f.away);
const day = byDay && (j === 0 || dayOf(F[j - 1]) !== dayOf(f)) ? '<div class="cl-sday">' + clE(clMcDate(f.ko)) + '</div>' : "";
return day + '<button class="cl-srow' + (arm ? " armd" : "") + (clOpen(f) ? "" : " lk") + '" onclick="clEdit(' + j + ')">' +
'<span class="t">' + (byDay ? "" : CL_DAYS[new Date(f.ko).getDay()] + '<br>') + clTime(f.ko) + '</span>' +
'<span class="h">' + clSideIcon(f, "home", 22) + '<span>' + clE(clDF(f) ? clSurname(H.name) : H.name) + '</span></span>' +
'<span class="sc' + (c ? "" : " none") + '">' + (c ? c[0] + "–" + c[1] : "–") + '</span>' +
'<span class="a"><span>' + clE(clDF(f) ? clSurname(A.name) : A.name) + '</span>' + clSideIcon(f, "away", 22) + '</span>' +
(arm ? '<span class="cl-c sm">C</span>' : '<span></span>') + '</button>';
}).join("");
const lg = (CL.leagues || []).find(l => l.series === k.card.series), b = lg && CL.board[lg.id + ":" + id];
if(lg && !b && clOnce("board:" + lg.id + ":" + id)) clLoadBoard(lg.id, id);
const who = b && b.members && b.members.length > 1 ? b4Sec("Who's in · " + lg.name) + '<div class="cl-who">' + b.members.map(m =>
'<span class="' + (m.called ? "" : "wait") + '">' + clCrest(m, 22) + clE(m.me ? "You" : m.display_name) + (m.called ? "" : " · 0 of " + F.length) + '</span>').join("") + '</div>' +
(b.members.some(m => !m.called && !m.me) ? '<button class="b4btn quiet" onclick="clNudge(\'' + lg.id + '\',' + id + ')">Nudge the ones who haven\'t</button>' : "") : "";
return b4Page({ title: "Your calls", ctx: clStr(k.card.label) + " · " + called + " of " + F.length + " called", back: "clBack()", cls: "clpage",
body: '<div class="cl-stampwrap" id="clstampwrap"><div class="b4card dark cl-slip' + (byDay ? " days" : "") + '">' + rows + '</div></div>' +
'<p class="cl-sum">Tap a match to change it. ' + (clKD(k) ? "Each match locks when its session starts." : "Each match locks at its own kick-off.") + '</p>' + clMoreNote(k) + clOutNote(id) + clWaitNote(mine) +
(open ? b4Btn("Lock in " + clE(k.card.label), "clLockIn()") : "") + clQzHTML(id) + who });
}
function clEdit(j){ audio(); const v = clV(); CL.i[v.card] = j; LEAGUE_VIEW.cl = { s: "card", card: v.card, from: v }; render(); }
async function clLockIn(){
audio();
const id = clV().card, k = CL.card[id];
clearTimeout(clFlushT);
const sent = await clFlush();
if(!sent && clMine(id).wait){ toast("Saved on this phone. They go as soon as BALL reaches the server."); return; }
try{ buzz([20, 40, 30]); }catch(e){}
try{ pushHook("lockin"); }catch(e){}
clStamp(clStr(k && k.card.label), () => { if(clOn()) clHomeGo(); });
}
function clStamp(label, then){
let el = null;
try{
el = document.createElement("div");
el.className = "cl-stamp" + (clReduced() ? " calm" : "");
el.innerHTML = '<b>Called<small>' + clE(label) + '</small></b>';
document.body.appendChild(el);
}catch(e){}
setTimeout(() => { try{ if(el && el.remove) el.remove(); }catch(e){} then && then(); }, clReduced() ? 500 : 1300);
}
async function clNudge(league, card){
audio(); clTlm("pl-nudge");
const L = (CL.leagues || []).find(l => l.id === league) || (CL.table[league] && CL.table[league].league), k = card != null ? CL.card[card] : null;
const first = k ? clF(card).filter(clOpen).map(f => f.ko).sort((a, b) => a - b)[0] : null;
const text = (k ? clStr(k.card.label) + (first ? " locks " + clDay(first) : "") + ". " : "") + "Your calls, " + clStr(L && L.name) + "!\n" + clJoinLine(league);
const blob = k ? await clCardImage(card, league) : null;
return blob ? clSharePNG(blob, "ball-call-it-" + clFile(k.card.label) + ".png", text) : clShareText(text);
}
function clNeedName(){
const a = acct();
if(!a.username){ acctUsernameSheet(true); return false; }
if(!a.asked16){ acctAgeSheet(); return false; }
if(!a.ageOk){ toast("Leagues are for players aged 16 and over.", true); return false; }
return true;
}
function clNew(){ if(!clNeedName()) return; clGo("new", { pick: "week", comps: [], teams: [] }); }
function clNewFilled(o){
LEAGUE_VIEW.fill = o;
render();
}
function clFilledGo(){
const f = LEAGUE_VIEW && LEAGUE_VIEW.fill, a = acct();
if(f && !f.go && !f.seen && clFillReady()) f.go = true;
if(!f || clV().s !== "home" || clBlocked() || !a.username || !a.asked16 || !a.ageOk || !f.go) return;
LEAGUE_VIEW.fill = null;
LEAGUE_VIEW.cl = { s: "new", pick: "clubs", comps: [], teams: f.teams.slice(), names: f.names, name: f.name, back: f.back };
try{ window.scrollTo(0, 0); }catch(e){}
}
function clFillReady(){ const a = acct(); return !clBlocked() && !!a.username && !!a.asked16 && !!a.ageOk; }
function clFillShow(why){
const f = typeof LEAGUE_VIEW !== "undefined" && LEAGUE_VIEW && LEAGUE_VIEW.fill;
if(!f || why === "connecting" || why === "offline") return false;
return !(f.go && why === "signedout");
}
function clFillHTML(f, why){
const a = acct(), mine = !why;
f.seen = true;
const names = (f.teams || []).map(k => clStr(f.names && f.names[k])).filter(Boolean);
const list = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names.join("");
const no16 = mine && a.asked16 && !a.ageOk;
const need = [[mine && !!a.username, "A username", "The name your mates see in the table."],
[mine && !!a.asked16 && !!a.ageOk, "The age check", "Leagues are for players aged 16 and over."]];
const row = n => '<li class="' + (n[0] ? "ok" : "") + '"><i aria-hidden="true">' + (n[0] && typeof ico === "function" ? ico("check") : "") + '</i><span><b>' + n[1] + (n[0] ? '<em class="cl-sr"> (done)</em>' : "") + '</b><small>' + n[2] + '</small></span></li>';
return '<div class="b4card dark cl-next cl-fill"><span class="cl-kick">Call It · a league of your own</span><h2>' + clE(f.name) + '</h2>' +
'<p class="cl-when">A prediction league on ' + (names.length || "") + ' local clubs: ' + clE(list) + '. Every match they play, in every competition. Call the scores and beat your mates.</p>' +
(no16 ? '<p class="cl-fillno">Leagues are for players aged 16 and over, so this one has to wait.</p>' + b4Btn("Back", f.back || "clFillOff()", "dark")
: '<div class="cl-fillneed"><b>What you need</b><ul>' + need.map(row).join("") + '</ul></div>' +
b4Btn(CL.starting ? "Starting…" : "Go on ›", "clFillGo()") + b4Btn("Not now", f.back || "clFillOff()", "dark") +
(why === "guest" ? '<p class="cl-guestnote">You start as a guest, no email needed. Save your progress any time and the league comes with you.</p>' : "")) + '</div>';
}
function clFillGo(){
audio();
const f = LEAGUE_VIEW && LEAGUE_VIEW.fill;
if(!f) return;
const why = clBlocked();
f.go = true;
if(why === "guest") return clGuestStart("fill");
if(why){ render(); return; }
clNeedName();
render();
}
function clFillOff(){ audio(); if(LEAGUE_VIEW) LEAGUE_VIEW.fill = null; render(); }
function clNameSug(){
const a = acct(), u = a.username ? a.username.replace(/_/g, " ") : "";
let club = "";
try{ club = clStr(ACCT.profile && ACCT.profile.club && ACCT.profile.club.name).trim(); }catch(e){}
return [u ? u.charAt(0).toUpperCase() + u.slice(1) + "'s League" : "The Prediction League"]
.concat(club ? [(club + " & Friends").slice(0, 30)] : [], ["Thursday Night Legends", "The Office", "Sunday League Lot"]);
}
const CL_MAX_CLUBS = 12, CL_CARD_MAX = 40;
const CL_FIND_SVG = '<svg class="cl-findic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><line x1="15.5" y1="15.5" x2="20.5" y2="20.5"/></svg>';
const CL_CODES = { bad_name: "A name of 2 to 30 letters, please.", under_16: "Leagues are for players aged 16 and over.",
no_username: "Pick a username first.", too_many: "You're in 20 leagues already.", slow_down: "That's a lot of new leagues. Try again tomorrow.",
not_found: "That football isn't on right now.", empty_filter: "Tick a competition or find a club first.",
too_many_clubs: "Twelve clubs is the most a league follows.", too_many_comps: "That's more competitions than BALL carries.",
unknown_comp: "One of those competitions isn't on right now.", unknown_club: "One of those clubs has no matches on BALL right now.",
bad_filter: "Couldn't read those matches. Try again.", not_owner: "Only the league's organiser can change its matches.",
started: "This league is under way on its football. Start a new league to call other matches." };
const clIco = n => typeof ico === "function" ? ico(n) : "";
const clNoFn = e => !!e && (e.code === "PGRST202" || /could not find the function/i.test(clStr(e.message)));
function clPickFrom(v){
if(!v.pick){
const s = clStr(v.series || "week");
v.pick = s === "week" ? "week" : clDarts(s) ? s : "comps";
if(s !== "week" && !v.comps) v.comps = mchComp("fb." + s) ? ["fb." + s] : [];
}
v.comps = (v.comps || []).filter(id => !!mchComp(id));
v.teams = (v.teams || []).slice(0, CL_MAX_CLUBS);
return v;
}
function clFilterOf(v){
if(v.pick === "week" || clDarts(v.pick)) return null;
return { comps: CL_COMPS.map(C => C.id).filter(id => (v.comps || []).includes(id)), teams: (v.teams || []).slice() };
}
const clFKey = f => f ? f.comps.join(",") + "|" + f.teams.join(",") : "week";
function clPlanOf(v){
if(clDarts(v.pick)) return { series: v.pick };
const f = clFilterOf(v);
if(!f) return { series: "week" };
if(!f.comps.length && !f.teams.length) return { empty: true };
if(f.comps.length === 1 && !f.teams.length) return { series: f.comps[0].slice(3), filter: f };
return { filter: f };
}
const clAnd = a => a.length < 2 ? clStr(a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const clTeamName = (key, names) => clTeam({ key, name: (names && names[key]) || key }).name;
function clFollowText(o){
o = o || {};
if(clDarts(o.series)) return CL_DARTS[o.series].follow;
const s = clStr(o.series), f = o.filter || (s && s !== "week" && mchComp("fb." + s) ? { comps: ["fb." + s], teams: [] } : null);
if(!f) return !s || s === "week" ? "The Card of the week" : clStr(o.series_name);
const comps = (f.comps || []).filter(id => !!mchComp(id)), tn = (f.teams || []).map(k => clTeamName(k, f.names));
const every = comps.length > 3 ? "Every match in " + comps.length + " competitions" : "Every " + clAnd(comps.map(id => mchComp(id).name)) + " match";
const clubs = tn.length > 3 ? tn.slice(0, 3).join(", ") + " and " + (tn.length - 3) + " more" : clAnd(tn);
if(!tn.length) return comps.length ? every : clStr(o.series_name);
if(!comps.length) return clubs + " · every competition";
return every + ", plus " + clubs + " in every competition";
}
function clLeagueFollow(id){
const t = CL.table[id], L = (t && t.league) || {}, l = (CL.leagues || []).find(x => x.id === id) || {};
return { series: L.series || l.series, series_name: L.series_name || l.series_name, kind: L.kind || l.kind, filter: L.filter || l.filter || null };
}
function clSeriesName(series, name){
if(/^c-/.test(clStr(series))){ const l = (CL.leagues || []).find(x => x.series === series); if(l && l.name) return clStr(l.name); }
return clStr(name);
}
const clKindOf = o => o.kind || (o.series === "week" ? "editorial" : /^c-/.test(clStr(o.series)) ? "custom" : "preset");
function clCallsLineHTML(o, change){
return '<div class="cl-leaguecalls"><span class="cl-kick">Calls</span><b>' + clE(clFollowText(o)) + '</b>' +
(change ? '<button class="cl-change" onclick="' + change + '">Change the matches</button>' : "") + '</div>';
}
function clPickerHTML(v, o){
o = o || {};
const opt = (id, ic, title, sub) => '<button class="cl-opt' + (v.pick === id ? " on" : "") + '" aria-pressed="' + (v.pick === id) + '" onclick="clPick(\'' + id + '\')">' +
'<span class="cl-optic" aria-hidden="true">' + ic + '</span><span class="m"><b>' + title + '</b><small>' + sub + '</small></span>' +
'<span class="cl-optck" aria-hidden="true">' + (v.pick === id ? clIco("check") : "") + '</span></button>';
const fan = typeof compFan === "function" ? compFan(["ere", "premier", "ucl"]) : "";
let html = '<div class="cl-opts">';
if(!o.noDarts && (v.darts || clDarts(v.pick))) Object.keys(CL_DARTS).filter(id => clDartsLive(id)).forEach(id => { html += opt(id, clDartsIco(), CL_DARTS[id].name, CL_DARTS[id].sub); });
if(!o.noWeek) html += opt("week", clIco("star"), "The Card of the week", "Ten big matches each week, Eredivisie and Premier League");
html += opt("comps", fan || clIco("trophy"), "Whole competitions", "Every match of the ones you tick: a league, a cup, or a few");
if(v.pick === "comps") html += clCompsHTML(v) + (v.teams.length || v.also ? clClubsHTML(v) : '<button class="cl-also" onclick="clAlso()">+ Add clubs as well</button>');
html += opt("clubs", clIco("shield"), "Your clubs", "Up to twelve clubs, every match they play, cups included");
if(v.pick === "clubs") html += clClubsHTML(v) + (v.comps.length || v.also ? clCompsHTML(v) : '<button class="cl-also" onclick="clAlso()">+ Add whole competitions as well</button>');
return html + '</div>';
}
function clCompsHTML(v){
return '<div class="cl-pane cl-cpane"><span class="cl-panelab">Tick the competitions</span>' + MCH_GROUPS.map(g =>
'<div class="cl-cgroup"><small>' + clE(g[1]) + '</small><div class="cl-cchips">' + CL_COMPS.filter(C => C.group === g[0]).map(C => {
const on = v.comps.includes(C.id);
return '<button class="cl-cchip' + (on ? " on" : "") + '" aria-pressed="' + on + '" onclick="clComp(\'' + C.id + '\')" title="' + clE(C.name) + '">' +
clBadge(C.id, 28) + '<span>' + clE(C.nick || C.name) + '</span>' + (on ? '<i aria-hidden="true">' + clIco("check") + '</i>' : "") + '</button>';
}).join("") + '</div></div>').join("") + '</div>';
}
function clClubsHTML(v){
const full = v.teams.length >= CL_MAX_CLUBS;
const chips = v.teams.length ? '<div class="cl-tchips">' + v.teams.map(k => {
const T = clTeam({ key: k, name: (v.names || {})[k] || k });
return '<button class="cl-tchip" onclick="clTeamDrop(\'' + clE(k) + '\')" aria-label="Take ' + clE(T.name) + ' off">' + clPatch({ key: k, name: T.name }, 20) +
'<span>' + clE(T.name) + '</span>' + clIco("close") + '</button>';
}).join("") + '</div>' : "";
return '<div class="cl-pane cl-tpane"><span class="cl-panelab">' + (v.teams.length ? v.teams.length + " of " + CL_MAX_CLUBS + " clubs" : "Find your clubs") + '</span>' + chips +
(full ? '<p class="cl-sum">Twelve clubs is the most a league follows. Take one off to add another.</p>'
: '<div class="cl-search">' + CL_FIND_SVG + '<input id="clteamq" class="cl-input" maxlength="30" autocomplete="off" spellcheck="false" placeholder="Ajax, Celtic, Napoli…" aria-label="Find a club" value="' +
clE(v.q || "") + '" oninput="clTeamFind(this.value)"></div><div id="clteamres" class="cl-tres" aria-live="polite">' + clTeamResultsHTML(v) + '</div>') + '</div>';
}
function clTeamHits(q, have){
const T = CL.teams || {}, n = mchNorm(q), rank = id => { const i = CL_COMPS.findIndex(C => C.id === id); return i < 0 ? 99 : i; };
if(n.length < 2) return [];
const hits = [];
Object.keys(T).forEach(k => {
if(have.includes(k)) return;
const e = T[k]; let own = null;
try{ own = e.s ? clubOf(e.s) : e.c; }catch(x){ own = e.c || null; }
const names = [e.n, own && own.name].filter(Boolean).map(mchNorm);
const at = names.some(x => x.startsWith(n)) ? 0 : names.some(x => x.includes(n)) ? 1 : -1;
if(at >= 0) hits.push({ k, at, r: rank(e.l), n: clStr(e.n) });
});
return hits.sort((a, b) => a.at - b.at || a.r - b.r || a.n.localeCompare(b.n)).slice(0, 8).map(h => h.k);
}
function clTeamResultsHTML(v){
if(!clStr(v.q).trim()) return "";
if(!CL.teams){ clTeamsLoad(); return '<p class="cl-sum">Getting the clubs…</p>'; }
const hits = clTeamHits(v.q, v.teams);
if(!hits.length) return mchNorm(v.q).length < 2 ? "" : '<p class="cl-sum">No club by that name in the competitions BALL carries.</p>';
return hits.map(k => {
const e = CL.teams[k], C = e.l ? mchComp(e.l) : null, T = clTeam({ key: k, name: e.n });
return '<button class="cl-tpick" onclick="clTeamAdd(\'' + k + '\')" aria-label="Add ' + clE(T.name) + '">' + clPatch({ key: k, name: e.n }, 26) +
'<span class="m"><b>' + clE(T.name) + '</b><small>' + clE(C ? C.name : "") + '</small></span><span class="cl-tadd" aria-hidden="true">+</span></button>';
}).join("");
}
function clPlanHTML(v){
if(clDarts(v.pick)) return '<div class="b4card dark cl-plan"><span class="cl-kick">Your league calls</span><b id="clfollow">' + clE(CL_DARTS[v.pick].follow) + '</b>' +
'<small id="clprev" class="cl-prev">' + clE(CL_DARTS[v.pick].plan) + '</small></div>';
const f = clFilterOf(v), empty = !!f && !f.comps.length && !f.teams.length;
return '<div class="b4card dark cl-plan"><span class="cl-kick">Your league calls</span><b id="clfollow">' +
clE(empty ? "Nothing yet: tick a competition or find a club" : clFollowText(f ? { filter: f } : { series: "week" })) + '</b>' +
'<small id="clprev" class="cl-prev">' + clE(empty ? "" : clPreviewLine(v)) + '</small></div>';
}
function clPreviewLine(v){
const f = clFilterOf(v);
if(!f) return "Ten matches a week, picked by BALL";
if(!f.comps.length && !f.teams.length) return "";
const P = (CL.prev || {})[clFKey(f)], weeks = P ? P.weeks : clPreviewLocal(f);
return weeks ? clPreviewSay(weeks) : "";
}
function clPreviewSay(weeks){
const n = weeks.map(w => Math.max(0, (w && w.n) | 0));
if(!n.some(Boolean)) return "No matches in the next three weeks yet: they come on as soon as they are set";
if(n.some(x => x > CL_CARD_MAX)) return "About " + CL_CARD_MAX + " matches a week: the most a card holds, the earliest first";
let avg = Math.round(n.slice(1).reduce((a, b) => a + b, 0) / Math.max(1, n.length - 1));
if(!avg) avg = n[0];
return "About " + avg + (avg === 1 ? " match" : " matches") + " a week";
}
function clPreviewLocal(f){
const T = CL.teams || {}, need = f.comps.concat(f.teams.map(k => (T[k] && T[k].l) || null));
if(!need.length || need.some(id => !id || !CL.mc[id])) return null;
const d = new Date(clNow()); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7);
const mon = d.getTime(), now = clNow(), seen = {}, out = [{ n: 0 }, { n: 0 }, { n: 0 }];
Object.keys(CL.mc).forEach(id => ((CL.mc[id] && CL.mc[id].rows) || []).forEach(x => {
if(seen[x.id] || clPlayed(x) || !/^(scheduled|tbd)$/.test(x.st) || x.ko <= now) return;
if(!(f.comps.includes(id) || f.teams.includes(x.h.key) || f.teams.includes(x.a.key))) return;
const w = Math.floor((x.ko - mon) / (7 * 864e5));
if(w >= 0 && w < 3){ out[w].n++; seen[x.id] = 1; }
}));
return out;
}
let clPrevT = null;
function clPreviewSoon(){ clearTimeout(clPrevT); clPrevT = setTimeout(clPreviewAsk, 400); }
async function clPreviewAsk(){
const v = clV();
if(!/^(new|matches)$/.test(v.s)) return;
const f = clFilterOf(v);
if(!f || (!f.comps.length && !f.teams.length)) return;
const key = clFKey(f), P = CL.prev || (CL.prev = {});
if(!(P[key] && Date.now() - P[key].at < 10 * 60e3)){
try{ const d = await clRpc("pl_custom_preview", { p_filter: f }); if(d.ok) P[key] = { at: Date.now(), weeks: d.weeks || [] }; }catch(e){}
}
const now = clV(), el = document.getElementById("clprev");
if(el && now === v && clFKey(clFilterOf(now)) === key) el.innerHTML = clE(clPreviewLine(now));
}
function clPickKeep(){ const v = clV(), el = document.getElementById("clname"); if(el) v.name = el.value; return v; }
function clPick(id){ audio(); const v = clPickKeep(); v.pick = id; v.also = false; render(); clPreviewSoon(); }
function clComp(id){
audio(); try{ buzz(8); }catch(e){}
const v = clPickKeep(), i = v.comps.indexOf(id);
if(i >= 0) v.comps.splice(i, 1); else v.comps.push(id);
render(); clPreviewSoon();
}
function clAlso(){ audio(); const v = clPickKeep(); v.also = true; render(); }
function clTeamFind(q){ const v = clV(); v.q = clStr(q); const el = document.getElementById("clteamres"); if(el) el.innerHTML = clTeamResultsHTML(v); }
function clTeamAdd(k){
audio();
const v = clPickKeep();
if(v.teams.length >= CL_MAX_CLUBS) return toast("Twelve clubs is the most a league follows.", true);
if(!v.teams.includes(k)) v.teams.push(k);
v.q = "";
render(); clPreviewSoon();
if(v.teams.length < CL_MAX_CLUBS) setTimeout(() => { try{ const el = document.getElementById("clteamq"); if(el && el.focus) el.focus(); }catch(e){} }, 0);
}
function clTeamDrop(k){ audio(); const v = clPickKeep(); v.teams = v.teams.filter(x => x !== k); render(); clPreviewSoon(); }
function clSeries(id){
audio();
const v = clPickKeep();
if(id === "week") v.pick = "week";
else { v.pick = "comps"; v.comps = mchComp("fb." + id) ? ["fb." + id] : []; v.teams = []; }
render();
}
function clNewPage(v){
clPickFrom(v);
const sug = clNameSug();
if(v.pick !== "week" && !clDarts(v.pick)) clPreviewSoon();
return b4Page({ title: "New league", ctx: "Call It", back: v.back || "clBack()", cls: "clpage", body:
b4Q("Name your league") +
'<input id="clname" class="cl-input" maxlength="30" autocomplete="off" value="' + clE(v.name != null ? v.name : sug[0]) + '" aria-label="League name">' +
'<div class="cl-chips">' + sug.slice(1).map(s => '<button onclick="clNameUse(this)">' + clE(s) + '</button>').join("") + '</div>' +
b4Q("What will you call?") + clPickerHTML(v) + clPlanHTML(v) +
(clDarts(v.pick) ? '<p class="cl-rules">' + CL_DARTS_RULES + '</p>' :
'<p class="cl-rules"><b>The rules:</b> the right result 2 points, the right goal difference 1 more, the exact score 2 more (5 in all). ' +
'The right winner that fewer than 1 in 5 of BALL called: 1 more. Your armband doubles one match a round.</p>') +
(clSup() ? '<p class="cl-sum">' + (clSupporter() ? "Your leagues take up to 200 players: you're a Supporter." : "Up to 50 players. A BALL Supporter's league takes 200.") + '</p>' : "") +
b4Btn("Start the league", "clCreate()") });
}
function clNameUse(b){ audio(); const el = document.getElementById("clname"); if(el && b) el.value = b.textContent; }
async function clCreate(){
audio();
if(!clNeedName()) return;
const v = clPickKeep(), name = clStr(v.name).trim(), plan = clPlanOf(clPickFrom(v));
if(name.length < 2) return toast("Give the league a name.", true);
if(plan.empty) return toast(CL_CODES.empty_filter, true);
if(CL.creating) return;
CL.creating = true;
try{
const d = await clRpc("pl_create_league", plan.series ? { p_name: name, p_series: plan.series } : { p_name: name, p_filter: plan.filter });
if(!d.ok) return toast(CL_CODES[d.code] || "Couldn't create it right now.", true);
CL.leagues = null; CL.cards = null;
LEAGUE_VIEW.cl = { s: "invite", league: d.id, code: d.code, name: d.name, fresh: true, from: null,
follow: { series: d.series || plan.series, series_name: d.series_name, kind: d.kind, filter: d.filter || plan.filter || null } };
render(); clLoad(true);
}catch(e){
toast(clNoFn(e) ? "Choosing your own matches isn't on the server yet: pick the Card of the week or one competition." : "Couldn't create it right now.", true);
}finally{ CL.creating = false; }
}
function clCanChange(id){
const t = CL.table[id];
return !!t && clOwner(id) && !clDarts(clLeagueFollow(id).series) && (clKindOf(clLeagueFollow(id)) === "custom" || t.last_seq == null);
}
function clMatchesGo(id){
audio();
const t = CL.table[id];
if(!t) return;
const o = clLeagueFollow(id), kind = clKindOf(o), f = o.filter, v = { league: id, kind, started: t.last_seq != null, from: clV(), comps: [], teams: [] };
if(kind === "custom" && f){ v.comps = (f.comps || []).slice(); v.teams = (f.teams || []).slice(); v.names = f.names || {}; v.pick = v.comps.length || !v.teams.length ? "comps" : "clubs"; }
else if(o.series === "week" || !o.series) v.pick = "week";
else { v.pick = "comps"; v.comps = mchComp("fb." + o.series) ? ["fb." + o.series] : []; }
v.was = clFKey(clFilterOf(v));
LEAGUE_VIEW.cl = Object.assign({ s: "matches" }, v); CL.err = null;
render();
try{ window.scrollTo(0, 0); }catch(e){}
}
function clMatchesPage(v){
clPickFrom(v);
const t = CL.table[v.league], custom = v.kind === "custom";
if(v.pick !== "week") clPreviewSoon();
return b4Page({ title: "The matches", ctx: t ? t.league.name : "Your league", back: "clBack()", cls: "clpage", body:
b4Q("What will your league call?") + clPickerHTML(v, { noWeek: custom && v.started }) + clPlanHTML(v) +
'<p class="cl-sum cl-fromnote"><b>' + (custom ? "From next week's card on." : "From the next card on.") + '</b> ' +
(custom ? "This week's card keeps its matches, and a match someone has called stays on its card." : "Nobody has played a card yet, so the league starts on its new matches.") + '</p>' +
b4Btn("Save the matches", "clMatchesSave()") });
}
async function clMatchesSave(){
audio();
const v = clV(), plan = clPlanOf(v), f = clFilterOf(v);
if(plan.empty) return toast(CL_CODES.empty_filter, true);
if(clFKey(f) === v.was) return clBack();
try{
const d = await clRpc("pl_league_filter", { p_league: v.league, p_filter: f || { series: "week" } });
if(!d.ok) return toast(d.code === "slow_down" ? "That's a lot of changes for now. Try again in a while." : CL_CODES[d.code] || "Couldn't save it right now.", true);
delete CL.table[v.league]; CL.leagues = null; CL.cards = null;
toast(d.kind === "custom" && d.from ? "Saved. " + d.from + " calls the new matches." : "Saved. The league calls its new matches.");
LEAGUE_VIEW.cl = Object.assign({}, v.from || { s: "table", league: v.league }); CL.err = null;
CL.asked["table:" + v.league] = Date.now();
render(); clLoadTable(v.league); clLoad(true);
}catch(e){ toast(clNoFn(e) ? "Changing the matches isn't on the server yet." : "Couldn't save it right now.", true); }
}
function clInvitePage(v){
const L = (CL.leagues || []).find(l => l.id === v.league) || {}, t = CL.table[v.league];
const seats = t ? t.rows.length : L.members || 1, max = (t && t.league.max_members) || 50;
const follow = v.follow || (L.series || t ? clLeagueFollow(v.league) : null);
return b4Page({ title: "Invite", ctx: v.name || L.name || "Your league", back: v.fresh ? "clHomeGo()" : "clBack()", cls: "clpage", body:
(v.fresh ? '<p class="cl-lead">' + clE(v.name) + ' is ready. Now the fun part: get your mates in.</p>' : "") +
(follow ? clCallsLineHTML(follow) : "") +
'<div class="lgcode cl-code"><span><small>League code</small><b>' + clE(clCode(v.code)) + '</b></span><button class="cl-copy" onclick="clCopy()">Copy</button></div>' +
b4Btn("Share the invite", "clInvite()") +
(clLeagueCard(v.league) ? b4Btn("Share the card", "clCardShare(" + clLeagueCard(v.league).card + ",'" + clE(v.league) + "')", "dark") : "") +
'<p class="cl-sum">Your mates tap the link, call the round straight away (as a guest if they like), and they are in the table.</p>' +
b4Sec("Seats · " + seats + " of " + max) +
(seats >= max && clSup() && !clSupporter() ? '<button class="b4btn quiet" onclick="supGate(\'league\')">Room for more?</button>' : "") +
(v.fresh ? b4Btn("Call the round ›", "clHomeGo()", "dark") : "") });
}
function clInviteText(v){
const lg = (CL.leagues || []).find(l => l.id === v.league || l.code === v.code), ds = clDarts((v.follow && v.follow.series) || (lg && lg.series));
if(ds) return "Call the World Darts Championship on BALL with me, in " + clStr(v.name) + ": the sets of every match from the first night, your champion, and the last 32 to fill.\n" + "Join my league " + clStr(v.name) + ": " + clJoinURL(v.code, v.name);
return "Call the scores every round on BALL, in my league " + clStr(v.name) + ".\n" + "Join my league " + clStr(v.name) + ": " + clJoinURL(v.code, v.name);
}
function clShareText(text, said){
try{ if(navigator.share) return navigator.share({ title: "BALL", text }).catch(() => {}); }catch(e){}
try{ navigator.clipboard.writeText(text).then(() => toast(said || "Copied. Paste it in your group."), () => toast(text)); }catch(e){ toast(text); }
}
function clInvite(){ audio(); const v = clV(); clShareText(clInviteText({ name: v.name || ((CL.leagues || []).find(l => l.id === v.league) || {}).name, code: v.code, league: v.league, follow: v.follow })); }
function clCopy(){ audio(); const v = clV(); try{ navigator.clipboard.writeText(v.code).then(() => toast("Code copied: " + clCode(v.code)), () => toast(clCode(v.code))); }catch(e){ toast(clCode(v.code)); } }
function clJoinPage(v){
const p = v.preview;
if(!p) return b4Page({ title: "Join a league", ctx: "Predictions", back: v.back || "clBack()", cls: "clpage", body:
b4Q("The league code", "6 letters and numbers, from the invite") +
'<div class="lgjoin cl-join"><input id="clcode" maxlength="7" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="K7Q 2PM" aria-label="League code" value="' + clE(v.code || "") + '">' +
'<button class="acsmall" onclick="clLook()">Look</button></div>' + (v.err ? '<p class="cl-err">' + clE(v.err) + '</p>' : "") });
const top = (p.top || []).map(r => '<span>' + clCrest(r, 26) + '<b>' + clE(r.display_name) + '</b><small>' + ordinal(r.pos) + '</small></span>').join("");
const facts = '<div class="cl-facts"><span><small>' + (clDarts(p.series) ? "Darts" : "Football") + '</small><b>' + clE(p.series_name) + '</b></span><span><small>Players</small><b>' + (p.members | 0) + '</b></span>' +
'<span><small>' + (p.card ? "Next up" : "Rounds") + '</small><b>' + (p.card ? clE(p.card.label) : "Every one") + '</b></span></div>';
return b4Page({ title: "You're invited", ctx: p.series_name, back: "clBack()", cls: "clpage", body:
'<div class="b4card dark cl-invited"><span class="cl-kick">Prediction league · ' + clE(p.series_name) + '</span><h2>' + clE(p.name) + '</h2>' +
'<p class="cl-callsline"><small>Calls</small> ' + clE(clFollowText(p)) + '</p>' +
'<p class="cl-when">' + p.members + ' player' + (p.members === 1 ? "" : "s") + (p.card ? ' · ' + clE(p.card.label) + (p.card.next_lock ? ' locks ' + clDay(p.card.next_lock) : "") : "") + '</p>' +
facts + (top ? '<div class="cl-who dark">' + top + '</div>' : "") + '</div>' +
(p.full ? '<div class="lgempty"><b>This league is full</b><span>Ask whoever sent the code to make room, or start your own.' + (clSup() ? " A BALL Supporter's league takes 200: tell whoever runs it." : "") + '</span></div>' + b4Btn("Start your own", "clNew()", "dark")
: b4Btn("Join the league", "clJoin()") + '<p class="cl-sum">' + (clDarts(p.series) ? "You call every match from 11 December: who wins, and the sets. The right winner is 2 points, the exact sets 5. Pick your champion before 27 December, then fill in the last 32."
: "You call every round: the score of each match. The right result is 2 points, the exact score 5.") + '</p>') });
}
async function clLook(code){
audio();
const v = clV(), el = document.getElementById("clcode");
code = leagueCodeFrom(clStr(code != null ? code : el ? el.value : "").replace(/\s+/g, ""));
if(!code){ v.err = "League codes are 6 letters and numbers."; return render(); }
v.code = code; v.err = null;
try{
const d = await clRpc("pl_league_preview", { p_code: code });
if(d.ok){ v.preview = d; return render(); }
if(d.code === "not_found") v.err = "No league with that code. Check it with whoever sent it.";
else v.err = d.code === "slow_down" ? "Too many looks for now. Try again in a while." : "Couldn't look that up right now.";
}catch(e){ v.err = "Couldn't look that up right now."; }
render();
}
async function clJoin(){
audio();
if(!clNeedName()) return;
const v = clV();
try{
const d = await clRpc("pl_join", { p_code: v.code });
if(!d.ok) return toast(({ not_found: "No league with that code.", full: "That league is full.", too_many: "You're in 20 leagues already.",
under_16: "Leagues are for players aged 16 and over.", no_username: "Pick a username first.", slow_down: "Too many tries for now. Try again in a while." })[d.code] || "Couldn't join right now.", true);
try{ acctLocalSet({ join: null, joinName: null }); }catch(e){}
toast(d.already ? "You're already in " + d.name + "." : d.back ? "Welcome back to " + d.name + ". Your points are as you left them." : "You're in " + d.name + "." + (d.base ? " You start level with last place: " + d.base + " pts." : ""));
CL.leagues = null; CL.cards = null;
LEAGUE_VIEW.cl = { s: "table", league: d.id, from: null };
render(); clLoad(true);
}catch(e){ toast("Couldn't join right now.", true); }
}
async function clJoinPending(code){
if(!code || !acct().signedIn) return false;
try{
const d = await clRpc("pl_league_preview", { p_code: code });
if(d.ok){
try{ acctLocalSet({ join: null, joinName: null }); }catch(e){}
if(!LEAGUE_VIEW) openLeague("callit");
LEAGUE_VIEW.seg = "callit";
LEAGUE_VIEW.cl = { s: "join", code, preview: d, from: null };
render();
return true;
}
if(d.code === "not_found"){ try{ acctLocalSet({ join: null, joinName: null }); }catch(e){} toast("No league with that code. Check it with whoever sent it.", true); }
}catch(e){ return false; }
return false;
}
function clTablePage(v){
const t = CL.table[v.league], known = (CL.leagues || []).find(l => l.id === v.league);
const pill = { label: "Leagues", say: "Your leagues", go: "clLeagueSheet('" + clE(v.league) + "')" };
const tab = v.qt === "quiz" || v.qt === "tg" ? v.qt : "pred", tabs = { label: "Which table", cur: tab, fn: "clTableTab", items: [["pred", "Predictions"], ["quiz", "Quiz"], ["tg", "Together"]] };
if(!t){
if(!CL.err && clOnce("table:" + v.league, 10000)) clLoadTable(v.league);
return stdPage({ title: (known && known.name) || "League", back: "clBack()", pill, tabs, cls: "clpage cl-std",
body: CL.err ? '<div class="lgempty"><b>' + clE(CL.err) + '</b><span>Check the connection and try again.</span></div>' : '<div class="lgskel"></div>' });
}
if(Date.now() - (CL.tableAt[v.league] || 0) > CL_STALE && clOnce("table:" + v.league, 15000)) clLoadTable(v.league);
const L = t.league;
return stdPage({ title: L.name, back: "clBack()", pill, tabs, cls: "clpage cl-std", body: tab === "quiz" ? clQuizTableHTML(L) : tab === "tg" ? clTgTableHTML(L) : clPredTableHTML(t) });
}
function clTableTab(k){ audio(); const v = clV(); if(!v) return; v.qt = k === "quiz" || k === "tg" ? k : "pred"; try{ haptic("select"); }catch(e){} render(); }
const CL_TZONES = { lead: { label: "Top of the table", c: "lead", s: 1 }, podium: { label: "The podium", c: "podium", s: 2 }, spoon: { label: "The wooden spoon", c: "spoon", s: 1 } };
function clTZone(rows){
const n = rows.length, last = rows.reduce((m, r) => Math.max(m, +r.pos || 0), 0);
return r => last < 2 ? "" : r.pos === 1 ? "lead" : n >= 3 && r.pos === last ? "spoon" : n >= 5 && r.pos <= 3 ? "podium" : "";
}
function clPredTableHTML(t){
const L = t.league, rows = t.rows || [], tied = {}, sup = CL.sup[L.id] || {};
rows.forEach(r => { tied[r.pos] = (tied[r.pos] || 0) + 1; });
const has = k => rows.some(r => r[k] != null), late = r => r.from_seq > L.from_seq && r.base;
const avg = r => r.cards > 0 ? (Math.round((r.pts - (+r.base || 0)) / r.cards * 10) / 10).toFixed(1) : null;
const crown = n => n ? '<span class="cl-crown" role="img" aria-label="' + n + ' round win' + (n === 1 ? "" : "s") + '">' + CL_CROWN + (n > 1 ? '<small>' + n + '</small>' : "") + '</span>' : "";
const cols = [{ k: "pts", h: "Pts", b: true, w: 50, a: "points" }, has("played") && { k: "played", h: "Played", w: 62, a: "played" },
has("exact") && { k: "exact", h: "Exact", w: 56, a: "exact" }, has("results") && { k: "results", h: "Right", w: 54, a: "right results" },
has("last") && { k: "last", h: "Last", w: 50, a: "last round" }, has("cards") && { k: "avg", h: "Avg", w: 52, a: "a round" }].filter(Boolean);
const zone = clTZone(rows);
const marks = r => (sup[r.user_id] ? supMark() : "") + crown(r.crowns) + (late(r) ? '<span class="std-key" role="img" aria-label="joined later, started on ' + r.base + '">j</span>' : "");
const T = rows.map(r => ({ pos: r.pos, tie: tied[r.pos] > 1, move: r.prev == null ? null : r.prev - r.pos, crest: clCrest(r, 36), name: clE(r.display_name), me: !!r.me, zone: zone(r),
go: r.user_id != null ? "clFrGo('" + clE(L.id) + "','" + clE(r.user_id) + "')" : null,
sub: marks(r) ? '<span class="std-keys">' + marks(r) + '</span>' : "",
vals: { pts: r.pts, played: r.played, exact: r.exact, results: r.results, last: r.last, avg: avg(r) } }));
const used = Object.keys(CL_TZONES).filter(k => T.some(r => r.zone === k));
const keys = [T.some(r => r.move) ? ['<span class="std-mv up">▲</span><span class="std-mv dn">▼</span>', "Places moved since the last round"] : null,
rows.some(r => r.crowns) ? [CL_CROWN, "Won a round, the number how many"] : null,
rows.some(r => sup[r.user_id]) ? [supMark(), "A BALL Supporter"] : null,
rows.some(late) ? ['<span class="std-key">j</span>', "Joined later, level with last place"] : null];
const solo = rows.length < 2 ? '<div class="lgempty"><b>Just you so far</b><span>Share the code and the table fills up. Everyone calls the same rounds.</span></div>' : "";
const dz = clDarts(L.series);
const said = { played: "<b>Played</b> the matches called and finished.", exact: dz ? "<b>Exact</b> the exact sets." : "<b>Exact</b> the exact scores.",
results: dz ? "<b>Right</b> the right winners, exact sets included." : "<b>Right</b> the right results, exact scores included.",
last: "<b>Last</b> the points from the last round.", avg: "<b>Avg</b> the points a round." };
const notes = '<p><b>Calls</b> ' + clE(clFollowText(clLeagueFollow(L.id))) + '.' +
(clCanChange(L.id) ? ' <button class="cl-change" onclick="clMatchesGo(\'' + L.id + '\')">Change the matches</button>' : "") + '</p>' +
(cols.length > 1 ? '<p>' + cols.slice(1).map(c => said[c.k]).join(" ") + '</p>' : "") +
'<p>Level on points: ' + (dz ? "more exact sets, then more right winners. Pts includes the champion pick and Fill the last 32. " :"more exact scores, then more right results. ") + rows.length + ' player' + (rows.length === 1 ? "" : "s") + ' · code ' + clE(clCode(L.code)) + '.</p>';
const owner = clOwner(L.id), darts = clDarts(L.series), meRow = rows.find(r => r.me), fin = clFinOf(L.id);
const finBar = fin ? '<button class="cl-banner cl-finbar" onclick="clFinalGo(\'' + clE(L.id) + '\')"><span class="cl-kick">' + (darts ? "The Worlds are over" : "Final whistle") + '</span>' +
'<b>' + clE(clChampSay(clFinChamps(fin), clFinChamps(fin).some(c => c.me))) + '</b><small>The final table and the honours ›</small></button>' : "";
return finBar + solo + stdHTML({ label: L.name + ", predictions", key: "cl:" + L.id, head: "Player", nameW: 140, cols, rows: T, zones: CL_TZONES }) +
stdKeyHTML({ keys, zones: CL_TZONES, show: used, head: "Top and bottom" }) + (darts ? clChampBoardHTML(L.id) + clBrBoardHTML(L.id) : "") + stdNotesHTML(notes) +
stdLinksHTML([fin ? { label: "Final table", sub: "The champion, the honours and a Share", go: "clFinalGo('" + clE(L.id) + "')" } : null,
meRow && meRow.user_id != null ? { label: "Past rounds", sub: "Every round, match by match. Tap a player for theirs", go: "clFrGo('" + clE(L.id) + "','" + clE(meRow.user_id) + "')" } : null,
{ label: "Share the table", sub: "A picture of it, for the group", go: "clTableShare('" + L.id + "')" },
{ label: "How points work", go: darts ? "clPointsSheet('darts')" : "clPointsSheet()" },
{ label: "Invite friends", sub: "Code " + clE(clCode(L.code)), go: "clInviteFrom('" + L.id + "')" },
{ label: "League settings", sub: owner ? "The matches, a nudge, the link, leaving" : "Leaving the league", go: "clSettingsSheet('" + L.id + "')" }], "The league");
}
const CL_QT_STALE = 60000;
const clQtNoFn = e => !!e && (e.code === "PGRST202" || e.status === 404 || /could not find the function/i.test(clStr(e.message)));
async function clQtLoad(league){
if(CL.qtBusy[league]) return;
CL.qtBusy[league] = true;
const was = CL.qt[league] || {};
try{
const d = await clRpc("qt_table", { p_league: league });
CL.qt[league] = d.ok ? { d, at: Date.now() } : { d: was.d, at: Date.now(), err: d.code === "slow_down" ? "slow" : d.code === "not_member" ? "gone" : "off" };
}catch(e){ CL.qt[league] = { d: was.d, at: Date.now(), err: clQtNoFn(e) ? "soon" : "off" }; }
CL.qtBusy[league] = false;
clRedraw();
}
try{ document.addEventListener("ball:played", () => { Object.keys(CL.qt).forEach(k => { CL.qt[k].at = 0; }); }); }catch(e){}
function clQtTab(k){ audio(); const v = clV(); if(!v) return; v.qtab = k === "season" ? "season" : "week"; try{ haptic("select"); }catch(e){} render(); }
const clQtForm = s => '<span class="lgform std-form" role="img" aria-label="Form: ' + clE(clStr(s).split("").join(" ")) + '">' +
clStr(s).split("").slice(-5).map(ch => '<i class="' + ({ W: "w", D: "d", L: "l" }[ch] || "") + '"></i>').join("") + '</span>';
function clQtWeekLeft(d){
const h = Math.max(0, Math.ceil(((+d.resets_at || 0) - (+d.server_now || 0)) / 36e5));
return h > 47 ? "starts again in " + Math.ceil(h / 24) + " days" : h > 1 ? "starts again in " + h + " hours" : "starts again within the hour";
}
function clQuizTableHTML(L){
const v = clV(), tab = v.qtab === "season" ? "season" : "week", S = CL.qt[L.id];
if(!S || (S.at || 0) < Date.now() - CL_QT_STALE) clQtLoad(L.id);
const chips = '<div class="cl-qtchips" role="group" aria-label="Which quiz table">' + [["week", "This week"], ["season", "Season"]].map(x =>
'<button class="tapchip" aria-pressed="' + (tab === x[0]) + '" onclick="clQtTab(\'' + x[0] + '\')">' + x[1] + '</button>').join("") + '</div>';
const links = stdLinksHTML([{ label: "Invite friends", sub: "Code " + clE(clCode(L.code)), go: "clInviteFrom('" + clE(L.id) + "')" }], "The league");
const empty = (b, t) => '<div class="lgempty cl-qtnone"><b>' + clE(b) + '</b><span>' + clE(t) + '</span></div>';
const d = S && S.d;
if(!d){
if(!S) return chips + '<div class="lgskel"></div>';
return chips + ({ soon: empty("The Quiz table starts soon", "Every game you finish while signed in will count here: its XP are your points, this week and over the season. Until then your games are safe on this phone."),
slow: empty("One moment", "That's a lot of looks at the table. Try again in a while."),
gone: empty("You're not in this league any more", "Its Quiz table is for its members.") }[S.err] ||
empty("Not available right now", "Check the connection and try again.")) + links;
}
const all = d.rows || [], n = (r, k) => +((r[tab] || {})[k]) || 0;
const rows = all.slice().sort((a, b) => n(a, "ord") - n(b, "ord")), played = rows.some(r => n(r, "played") > 0);
const linked = (() => { try{ return !!acct().linked; }catch(e){ return false; } })();
const guests = +d.guests || 0, sup = CL.sup[L.id] || {};
const you = linked ? "" : '<p class="cl-qtline">You\'re here as a guest: sign in and your games count on this table too.</p>';
const who = rows.length + ' player' + (rows.length === 1 ? "" : "s") + (guests ? ' · ' + guests + ' guest' + (guests === 1 ? " isn\'t" : "s aren\'t") + ' on the table until they sign in' : "");
const when = tab === "week" ? "This week runs Monday to Sunday, Amsterdam time, and " + clQtWeekLeft(d) + "." : "The season runs from 1 July" + (d.season ? " (" + clE(clStr(d.season).replace("-", "–")) + ")" : "") + ".";
const before = tab === "week" && rows.some(r => +((r.season || {}).played) > 0);
if(!played) return chips + you + empty(before ? "No games this week yet" : "No games on the table yet",
before ? "The week starts every Monday. Finish any game while signed in and your points land here; the season so far is under Season."
: "Finish any game while signed in and its XP land here as points, for you and every league mate. " + who + ".") +
stdNotesHTML('<p><b>Points</b> are the XP from every game you finish while signed in. ' + when + ' Games count from the day you joined the league.</p>') + links;
const T = rows.map(r => ({ pos: n(r, "pos"), user_id: r.user_id }));
const tied = {}; T.forEach(r => { tied[r.pos] = (tied[r.pos] || 0) + 1; });
const zone = clTZone(T), form = rows.some(r => clStr((r[tab] || {}).form) !== "");
const cols = [{ k: "pts", h: "Pts", b: true, w: 56, a: "points" }, { k: "played", h: "Played", w: 62, a: "played" }, { k: "daily", h: "Daily", w: 56, a: "from the Daily three" }]
.concat(form ? [{ k: "form", h: "Form", w: 86, a: "" }] : []);
const was = clQtWas(L.id + ":" + tab, d, rows.map((r, i) => [r.user_id, T[i].pos]));
const meQ = rows.find(r => r.me);
clQtProbe(L.id, meQ && meQ.user_id);
const R = rows.map((r, i) => ({ pos: T[i].pos, tie: tied[T[i].pos] > 1, crest: clCrest(r, 36), name: clE(r.display_name), me: !!r.me, zone: zone(T[i]),
go: CL.qtpOk === true && r.user_id != null ? "clQtFrGo('" + clE(L.id) + "','" + clE(r.user_id) + "')" : null,
move: was && r.user_id != null && was[r.user_id] != null && was[r.user_id] !== T[i].pos ? was[r.user_id] - T[i].pos : null,
sub: sup[r.user_id] ? '<span class="std-keys">' + supMark() + '</span>' : "",
vals: { pts: nf(n(r, "pts")), played: n(r, "played"), daily: nf(n(r, "daily")), form: clStr((r[tab] || {}).form) ? clQtForm(r[tab].form) : "" } }));
const used = Object.keys(CL_TZONES).filter(k => R.some(r => r.zone === k));
const keys = [form ? ['<span class="lgform std-form"><i class="w"></i><i class="d"></i><i class="l"></i></span>', "Won, drawn, lost: the last five games against someone, the newest on the right"] : null,
rows.some(r => sup[r.user_id]) ? [supMark(), "A BALL Supporter"] : null];
const notes = '<p><b>Pts</b> the XP from every game you finish while signed in. <b>Played</b> the games finished. <b>Daily</b> the points from each day\'s three: the Daily Ball, Letter Box and the day\'s list.' +
(form ? ' <b>Form</b> the last five games against someone.' : "") + '</p>' +
'<p>' + when + ' Games count from the day you joined the league.</p>' +
'<p>Level on points: more from the Daily three, then a shared place. ' + who + '.</p>';
return chips + you + (rows.length < 2 ? '<div class="lgempty"><b>Just you so far</b><span>Share the code and the table fills up. Every game counts, for everyone.</span></div>' : "") +
stdHTML({ label: L.name + ", quiz, " + (tab === "week" ? "this week" : "the season"), key: "qt:" + L.id + ":" + tab, head: "Player", nameW: 140, cols, rows: R, zones: CL_TZONES }) +
stdKeyHTML({ keys, zones: CL_TZONES, show: used, head: "Top and bottom" }) + stdNotesHTML(notes) + links;
}
const CL_QTSEEN = "ball4-pl-qtseen";
function clQtWas(k, d, pos){
CL.qtLook = CL.qtLook || {};
const L = CL.qtLook[k];
if(L && L.d === d) return L.was;
let all = {}; try{ all = JSON.parse(localStorage.getItem(CL_QTSEEN)) || {}; }catch(e){}
const was = all[k] && all[k].pos || null, now = {};
pos.forEach(([u, p]) => { if(u != null) now[u] = p; });
all[k] = { at: Date.now(), pos: now };
const keys = Object.keys(all); if(keys.length > 40) keys.sort((a, b) => all[a].at - all[b].at).slice(0, keys.length - 40).forEach(x => delete all[x]);
try{ localStorage.setItem(CL_QTSEEN, JSON.stringify(all)); }catch(e){}
CL.qtLook[k] = { d, was };
if(was) setTimeout(() => clQtSlide(k, pos.map(x => x[0]), was, now), 0);
return was;
}
function clQtSlide(k, ids, was, now){
try{
const S0 = (CL.qt[k.slice(0, k.lastIndexOf(":"))] || {}).d, mine = S0 && (S0.rows || []).find(r => r.me), u = mine && mine.user_id;
if(!u || was[u] == null || was[u] === now[u] || typeof fxSlideRows !== "function") return;
const box = document.querySelector('[data-k="qt:' + k + '"]'); if(!box) return;
const els = Array.from(box.querySelectorAll(".std-row:not(.std-hd):not(.std-gap)"));
if(els.length !== ids.length) return;
const order = ids.slice().sort((a, b) => (was[a] == null ? 1e9 : was[a]) - (was[b] == null ? 1e9 : was[b]) || ids.indexOf(a) - ids.indexOf(b)), prev = {};
order.forEach((x, i) => { prev[x] = i; });
fxSlideRows(els, ids, prev, { delay: 200 });
const row = els[ids.indexOf(u)];
if(row && typeof ptyGlow === "function") ptyGlow(row, 700);
}catch(e){}
}
const CL_TG_STALE = 60000;
async function clTgLoad(league){
if(CL.tgBusy[league]) return;
CL.tgBusy[league] = true;
const was = CL.tg[league] || {};
try{
const d = await clRpc("tg_table", { p_league: league });
CL.tg[league] = d.ok ? { d, at: Date.now() } : { d: was.d, at: Date.now(), err: d.code === "slow_down" ? "slow" : d.code === "not_member" ? "gone" : "off" };
}catch(e){ CL.tg[league] = { d: was.d, at: Date.now(), err: clQtNoFn(e) ? "soon" : "off" }; }
CL.tgBusy[league] = false;
clRedraw();
}
try{ document.addEventListener("ball:together", () => { Object.keys(CL.tg).forEach(k => { CL.tg[k].at = 0; }); clRedraw(); }); }catch(e){}
function clTgTab(k){ audio(); const v = clV(); if(!v) return; v.tgtab = k === "season" ? "season" : "week"; try{ haptic("select"); }catch(e){} render(); }
const CL_TG_GAME = { simple: "Simple Ball", classic: "Let's Ball", matchday: "Matchday", career: "Career Path", hilo: "Higher or Lower" };
const clTgGame = g => { try{ const s = playGameLook(g); if(s && s.name) return s.name; }catch(e){} return CL_TG_GAME[g] || "A game"; };
const CL_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const clTgWhen = ms => { const t = +ms || 0, d = new Date(t); return clNow() - t < 6 * 864e5 ? clDay(t) : d.getDate() + " " + CL_MON[d.getMonth()]; };
function clTgForm(f){
f = (Array.isArray(f) ? f : []).slice(-5);
if(!f.length) return "";
const cls = x => +x.p === 1 ? (x.eq ? "d" : "w") : +x.p >= +x.of ? "l" : "";
return '<span class="cl-tgform" role="img" aria-label="' + clE("Form: " + f.map(x => (x.eq ? "joint " : "") + ordinal(+x.p) + " of " + x.of).join(", ")) + '">' +
f.map(x => '<i class="' + cls(x) + '">' + (+x.p || "") + '</i>').join("") + '</span>';
}
function clTgGameHTML(g, league){
const P = Array.isArray(g.players) ? g.players : [], top = P.filter(p => +p.place === 1), out = P.filter(p => !p.user_id).length;
const nm = p => p && p.user_id ? clE(p.display_name || "A member") : "someone outside the league";
const names = top.map(nm);
const head = !names.length ? "Played" : names.length === 1 ? names[0] + " won" : names.slice(0, -1).join(", ") + " and " + names[names.length - 1] + " shared first";
const line = P.filter(p => p.user_id).map(p => '<span>' + (p.eq ? "=" : "") + ordinal(+p.place) + ' ' + clE(p.display_name || "A member") + '</span>').join("") +
(out ? '<span>' + out + ' from outside the league</span>' : "");
const by = g.by ? (g.by.me ? "you" : clE(g.by.display_name || "a member")) : "a player who has left";
return '<div class="cl-tgg"><div class="cl-tgg-top"><b>' + clE(clTgGame(g.game)) + '</b><small>' + clE(clTgWhen(g.at)) + '</small></div>' +
'<div class="cl-tgg-win">' + head.replace(/^someone/, "Someone") + '</div><div class="cl-tgg-pl">' + line + '</div>' +
'<div class="cl-tgg-by"><span>Recorded by ' + by + '</span>' + (g.mine ? '<button class="cl-tgrm" onclick="clTgRemoveAsk(\'' + clE(g.id) + '\',\'' + clE(league) + '\')" aria-label="' +
clE("Remove this game of " + clTgGame(g.game) + ", " + clTgWhen(g.at)) + '">Remove</button>' : "") + '</div></div>';
}
function clTgRemoveAsk(id, league){
audio();
sheet('<h2>Remove this game?</h2><p class="pgsheetp">It comes off the Together table for everyone in the league. Whoever recorded a game, and anyone who played in it, can take a wrong one off.</p>' +
'<div class="cl-two">' + b4Btn("Remove it", "closeSheet();clTgRemove('" + clE(id) + "','" + clE(league) + "')", "gold") + b4Btn("Keep it", "closeSheet()", "dark") + '</div>');
}
async function clTgRemove(id, league){
audio();
try{
const d = await clRpc("tg_remove", { p_result: id });
if(d.ok) toast("Taken off the Together table.");
else toast(d.code === "not_found" ? "That game is off the table already." : d.code === "not_yours" ? "Only whoever recorded it, or played in it, can take it off."
: d.code === "slow_down" ? "That's a lot at once. Try again in a while." : "That didn't work. Try again in a moment.", d.code !== "not_found");
}catch(e){ toast("Not available right now. Check the connection and try again.", true); }
if(CL.tg[league]) CL.tg[league].at = 0;
clTgLoad(league);
}
function clTgTableHTML(L){
const v = clV(), tab = v.tgtab === "season" ? "season" : "week", S = CL.tg[L.id];
if(!S || (S.at || 0) < Date.now() - CL_TG_STALE) clTgLoad(L.id);
const chips = '<div class="cl-qtchips" role="group" aria-label="Which Together table">' + [["week", "This week"], ["season", "Season"]].map(x =>
'<button class="tapchip" aria-pressed="' + (tab === x[0]) + '" onclick="clTgTab(\'' + x[0] + '\')">' + x[1] + '</button>').join("") + '</div>';
const links = stdLinksHTML([{ label: "Invite friends", sub: "Code " + clE(clCode(L.code)), go: "clInviteFrom('" + clE(L.id) + "')" }], "The league");
const empty = (b, t) => '<div class="lgempty cl-qtnone"><b>' + clE(b) + '</b><span>' + clE(t) + '</span></div>';
const pts = '<p><b>Pts</b> 1st 3, 2nd 2, 3rd 1, last always 0 (two players: 3 and 0). A shared place shares its points, rounded down: a draw of two is 1 each.</p>' +
'<p>A game counts when two or more members play it.</p>';
const wait = (() => { try{ return outboxLoad().filter(x => x && x.kind === "together" && x.payload && x.payload.league === L.id).length; }catch(e){ return 0; } })();
const waiting = wait ? '<p class="cl-qtline">' + (wait === 1 ? "A game played together on this phone is" : wait + " games played together on this phone are") +
' still to be sent: ' + (wait === 1 ? "it lands" : "they land") + ' here once the phone is online.</p>' : "";
const d = S && S.d;
if(!d){
if(!S) return chips + waiting + '<div class="lgskel"></div>';
return chips + waiting + ({ soon: empty("The Together table starts soon", "Soon a game you play round one phone can count for the league: pick the league above the players, tap who's playing, and the places land here."),
slow: empty("One moment", "That's a lot of looks at the table. Try again in a while."),
gone: empty("You're not in this league any more", "Its Together table is for its members.") }[S.err] ||
empty("Not available right now", "Check the connection and try again.")) + links;
}
const all = d.rows || [], n = (r, k) => +((r[tab] || {})[k]) || 0, recent = Array.isArray(d.recent) ? d.recent : [];
const rows = all.filter(r => n(r, "played") > 0).sort((a, b) => n(a, "ord") - n(b, "ord"));
const yet = all.length - rows.length, guests = +d.guests || 0, sup = CL.sup[L.id] || {};
const linked = (() => { try{ return !!acct().linked; }catch(e){ return false; } })();
const you = linked ? "" : '<p class="cl-qtline">You\'re here as a guest: sign in and you can play for the league too.</p>';
const when = tab === "week" ? "This week runs Monday to Sunday, Amsterdam time, and " + clQtWeekLeft(d) + "." : "The season runs from 1 July" + (d.season ? " (" + clE(clStr(d.season).replace("-", "–")) + ")" : "") + ".";
const who = [yet ? yet + " member" + (yet === 1 ? " hasn't" : "s haven't") + " played together " + (tab === "week" ? "this week" : "this season") + " yet" : "",
guests ? guests + " guest" + (guests === 1 ? " isn't" : "s aren't") + " on the table until they sign in" : ""].filter(Boolean).join(" · ");
const recentHTML = recent.length ? b4Sec("Recent games together") + '<div class="cl-tgrecent">' + recent.map(g => clTgGameHTML(g, L.id)).join("") + '</div>' : "";
if(!rows.length){
const before = tab === "week" && all.some(r => +((r.season || {}).played) > 0);
return chips + waiting + you + empty(before ? "Nobody has played together this week" : "Nobody has played together yet",
before ? "The week starts every Monday. The season so far is under Season."
: "Playing round one phone? Above the players, pick this league under Play for a league and tap two or more members. Pub Night, Derby Duel, Tiki-Taka-Toe: every game you play together counts.") +
stdNotesHTML(pts + '<p>' + when + '</p>') + recentHTML + links;
}
const T = rows.map(r => ({ pos: (r[tab] || {}).pos == null ? null : n(r, "pos") }));
const tied = {}; T.forEach(r => { tied[r.pos] = (tied[r.pos] || 0) + 1; });
const zone = clTZone(T), form = rows.some(r => Array.isArray((r[tab] || {}).form) && r[tab].form.length > 0);
const cols = [{ k: "pts", h: "Pts", b: true, w: 50, a: "points" }, { k: "played", h: "Played", w: 62, a: "played" }, { k: "wins", h: "Wins", w: 54, a: "wins" }]
.concat(form ? [{ k: "form", h: "Form", w: 112, a: "" }] : []);
const R = rows.map((r, i) => ({ pos: T[i].pos, tie: tied[T[i].pos] > 1, crest: clCrest(r, 36), name: clE(r.display_name), me: !!r.me, zone: zone(T[i]),
sub: sup[r.user_id] ? '<span class="std-keys">' + supMark() + '</span>' : "",
vals: { pts: n(r, "pts"), played: n(r, "played"), wins: n(r, "wins"), form: clTgForm((r[tab] || {}).form) } }));
const keys = [form ? ['<span class="cl-tgform"><i class="w">1</i><i class="d">1</i><i class="l">4</i></span>', "The last five places, the newest on the right: won it, a shared first, last"] : null,
rows.some(r => sup[r.user_id]) ? [supMark(), "A BALL Supporter"] : null];
const notes = pts + '<p><b>Played</b> the games played together for the league. <b>Wins</b> the outright firsts.' + (form ? ' <b>Form</b> the last five places.' : "") + '</p>' +
'<p>' + when + ' Level on points: more wins, then a shared place.</p>' + (who ? '<p>' + who + '.</p>' : "") +
'<p>Every game says who recorded it. Whoever recorded a game, and anyone who played in it, can remove a wrong one.</p>';
return chips + waiting + you +
stdHTML({ label: L.name + ", together, " + (tab === "week" ? "this week" : "the season"), key: "tg:" + L.id + ":" + tab, head: "Player", nameW: 140, cols, rows: R, zones: CL_TZONES }) +
stdKeyHTML({ keys }) + stdNotesHTML(notes) + recentHTML + links;
}
function clLeagueSheet(cur){
audio();
const L = CL.leagues || [];
sheet('<h2>Your leagues</h2>' + L.map(l => '<button class="lgpick' + (l.id === cur ? " on" : "") + '" onclick="closeSheet();clGo(\'table\',{league:\'' + clE(l.id) + '\'})"><b>' + clE(l.name) + '</b><span>' +
l.members + ' player' + (l.members === 1 ? "" : "s") + (l.pos ? ' · you\'re ' + ordinal(l.pos) : "") + '</span></button>').join("") +
'<div class="cl-two">' + b4Btn("New league", "closeSheet();clNew()", "dark") + b4Btn("Join with code", "closeSheet();clGo('join')", "dark") + '</div>');
}
function clPointsSheet(sport){
audio();
if(sport === "darts") return clDartsPointsSheet();
sheet('<h2>How points work</h2><p class="pgsheetp">Every match of a round, you call the score.</p>' +
'<div class="std-legend cl-pointskey">' + [["2", "The right result: the winner, or a draw"], ["+1", "The right goal difference as well"], ["+2", "The exact score as well: 5 in all"],
["+1", "The right winner that fewer than 1 in 5 of BALL called"], ["×2", "Your armband doubles one match a round"]].map(k => '<div class="std-lg"><span class="std-lk">' + k[0] + '</span><span>' + k[1] + '</span></div>').join("") + '</div>' +
'<p class="pgsheetp">Level on points: more exact scores, then more right results. Join late and you start level with last place.</p>' +
b4Btn("Close", "closeSheet()", "dark"));
}
function clSettingsSheet(id){
audio();
const t = CL.table[id], L = t ? t.league : { id, name: "This league" }, owner = clOwner(id), k = clLeagueCard(id), card = k && k.open > 0 ? k.card : null;
sheet('<h2>' + clE(L.name) + '</h2><p class="pgsheetp">' + (owner ? "You run this league." : "Whoever started it runs this league.") + '</p>' +
(owner && clCanChange(id) ? b4Btn("Change the matches", "closeSheet();clMatchesGo('" + id + "')", "dark") : "") +
(owner && card != null ? b4Btn("Nudge the league", "closeSheet();clNudge('" + id + "'," + card + ")", "dark") : "") +
(owner ? b4Btn("Copy the invite link", "closeSheet();clCopyLink('" + id + "')", "dark") : "") +
(owner ? '<p class="pgsheetp">To take a player off the table, tap them in the table.</p>' : "") +
'<button class="b4btn quiet" onclick="closeSheet();setTimeout(() => clLeaveAsk(\'' + id + '\'), 200)">Leave this league</button>');
}
function clInviteFrom(id){ const t = CL.table[id]; if(t) clGo("invite", { league: id, code: t.league.code, name: t.league.name, from: clV() }); }
const CL_CROWN = '<svg viewBox="0 0 24 18" width="16" height="12" aria-hidden="true"><path d="M2 16h20l-2-11-5 5-3-8-3 8-5-5z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
function clLeaveAsk(id){
audio();
const t = CL.table[id], name = t ? t.league.name : "this league";
sheet('<h2>Leave ' + clE(name) + '?</h2><p class="pgsheetp">Your calls stay yours, but you drop out of this table. You can join again with the code, and you come back with the points you had.</p>' +
'<button class="bigbtn" onclick="clLeave(\'' + id + '\')">Leave the league</button><button class="acnot" onclick="closeSheet()">Stay</button>');
}
async function clLeave(id){
audio(); closeSheet();
try{
const d = await clRpc("pl_leave", { p_league: id });
if(!d.ok) return toast("Couldn't leave right now.", true);
delete CL.table[id]; CL.leagues = null; CL.cards = null;
toast("You left the league.");
clHomeGo();
}catch(e){ toast("Couldn't leave right now.", true); }
}
function clFrGo(league, user){
clGo("friend", { league, user, i: 0, from: clV() });
clFrLoad(clV());
}
const clFrRow = v => { const t = CL.table[v.league]; return t ? (t.rows || []).find(r => String(r.user_id) === String(v.user)) || null : null; };
async function clFrRounds(league, force){
const t = CL.table[league], L = t && t.league;
if(!L) return;
const have = CL.rounds[league];
if(have && !force && Date.now() - have.at < CL_STALE) return;
if(!force && !clOnce("rounds:" + league, 8000)) return;
let list = null;
try{
const sb = sbClient(), r = sb && sb.from ? await sb.from("pl_cards").select("id,seq,label,status").eq("series_id", L.series) : null;
if(r && !r.error && Array.isArray(r.data)) list = r.data;
}catch(e){}
const front = (CL.cards || []).filter(c => c.series === L.series).map(c => ({ id: c.card, seq: c.seq, label: c.label, status: c.status }));
if(!list) list = (have && have.list) || [];
const seen = {}, all = list.concat(front).filter(c => { if(seen[c.id]) return false; seen[c.id] = 1; return true; });
const onFront = id => front.some(c => +c.id === +id);
CL.rounds[league] = { at: Date.now(), list: all.filter(c => +c.seq >= +(L.from_seq || 0) && (c.status === "live" || c.status === "done" || onFront(c.id)))
.sort((a, b) => b.seq - a.seq) };
}
async function clFrLoad(v, force){
if(!v || !v.league) return;
if(!CL.table[v.league]) await clLoadTable(v.league);
await clFrRounds(v.league, force);
const R = clFrList(v), c = R[Math.min(v.i || 0, Math.max(0, R.length - 1))];
if(c){
const key = v.league + ":" + c.id;
if(force || !CL.card[c.id] || Date.now() - (CL.cardAt[c.id] || 0) > CL_STALE) await clLoadCard(c.id, true);
if(force || !CL.board[key] || Date.now() - (CL.board[key].at || 0) > CL_STALE) await clLoadBoard(v.league, c.id, true);
await clRxLoad(v.league, c.id, force);
}
const t = CL.table[v.league];
if(t && clDarts(t.league.series)) clFrBoards(v.league);
clRedraw();
}
const clFrList = v => { const row = clFrRow(v), R = (CL.rounds[v.league] || {}).list || []; return row ? R.filter(c => +c.seq >= +(row.from_seq || 0)) : R; };
function clFrBoards(id){
CL.cb = CL.cb || {}; CL.bb = CL.bb || {};
if(clOnce("cb:" + id, 45000)) clRpc("pl_champion_board", { p_league: id }).then(d => { if(d && d.ok){ CL.cb[id] = d; clRedraw(); } }).catch(() => {});
if(clOnce("bb:" + id, 45000)) clRpc("pl_bracket_board", { p_league: id }).then(d => { if(d && d.ok){ CL.bb[id] = d; clRedraw(); } }).catch(() => {});
}
function clFrStep(d){ audio(); const v = clV(), n = clFrList(v).length; v.i = Math.max(0, Math.min(n - 1, (v.i || 0) + d)); render(); clFrLoad(v); }
const CL_WHY = { result: "right result", diff: "goal difference", near: "sets one off", exact: "exact score", crowd: "against the crowd" };
function clWhy(pts, flags, f, arm, x){
if(pts == null) return "";
const darts = clDF(f);
let parts = [];
try{ const P = (typeof window !== "undefined" && window.PLScore) || (typeof PLScore !== "undefined" ? PLScore : null);
if(P && P.parts) parts = P.parts(+flags || 0, f.rules || undefined, darts ? "darts" : "football"); }catch(e){}
const word = k => darts ? ({ result: "right winner", exact: "exact sets" }[k] || CL_WHY[k]) : CL_WHY[k];
const said = parts.map(p => word(p[0]) + " " + p[1]);
if(!said.length) said.push(+pts ? pts + " pts" : darts ? "wrong winner" : "wrong result");
return said.join(", ") + (arm && +pts ? ", armband ×" + x + " = " + (+pts * x) : "");
}
function clFrPage(v){
const t = CL.table[v.league], row = clFrRow(v);
if(!t || !row){
if(t && !row) return b4Page({ title: "Player", ctx: t.league.name, back: "clBack()", cls: "clpage", body: '<div class="lgempty"><b>Not in this league any more</b><span>They left, or were taken off the table.</span></div>' });
if(!CL.err && clOnce("frt:" + v.league, 10000)) clFrLoad(v);
return b4Page({ title: "Player", ctx: CL.err || "Loading…", back: "clBack()", cls: "clpage", body: CL.err ? "" : '<div class="lgskel"></div>' });
}
const L = t.league, me = !!row.me, darts = clDarts(L.series), name = me ? "You" : clStr(row.display_name);
const cb = darts && CL.cb && CL.cb[L.id], bb = darts && CL.bb && CL.bb[L.id];
const champ = cb ? +(((cb.members || []).find(m => String(m.user_id) === String(row.user_id)) || {}).points || 0) : null;
const br = bb ? +(((bb.members || []).find(m => String(m.user_id) === String(row.user_id)) || {}).points || 0) : null;
const base = +row.base || 0, total = +row.pts || 0;
const rounds = total - base - (champ || 0) - (br || 0);
const bit = (lab, n, op) => '<span class="cl-frbit"><small>' + lab + '</small><b>' + (op || "") + (n == null ? "…" : n) + '</b></span>';
const late = base > 0 || +row.from_seq > +L.from_seq;
const sum = '<div class="cl-frsum">' + bit("Rounds", darts && (champ == null || br == null) ? null : rounds) +
(darts ? bit("Champion", champ, "+") + bit("Last 32", br, "+") : "") + (late ? bit("Start", base, "+") : "") + bit("Total", total, "=") + '</div>';
const head = '<div class="b4card dark cl-frhead"><div class="cl-frwho">' + clCrest(row, 44) + '<div><b>' + clE(name) + '</b><small>' +
(row.pos ? ordinal(row.pos) + " of " + (t.rows || []).length + " · " : "") + total + ' pts</small></div></div>' + sum +
(late ? '<p class="cl-frnote">' + (me ? "You" : clE(row.display_name)) + ' joined later and started level with last place: ' + base + ' pts.</p>' : "") + '</div>';
const R = clFrList(v), i = Math.min(v.i || 0, Math.max(0, R.length - 1)), c = R[i];
if(!CL.rounds[v.league] && clOnce("frr:" + v.league, 8000)) clFrLoad(v);
let body = head;
if(!c) body += CL.rounds[v.league] ? '<div class="lgempty"><b>No rounds yet</b><span>Once a round is under way, its calls and points show here.</span></div>' : '<div class="lgskel"></div>';
else{
const k = CL.card[c.id], b = CL.board[v.league + ":" + c.id];
if((!k || !b) && clOnce("frc:" + v.league + ":" + c.id, 8000)) clFrLoad(v);
const m = b && (b.members || []).find(x => String(x.user_id) === String(row.user_id)), mine = b && (b.members || []).find(x => x.me);
const nav = '<div class="cl-frnav"><button class="cl-frarr" onclick="clFrStep(1)"' + (i >= R.length - 1 ? " disabled" : "") + ' aria-label="An older round">‹</button>' +
'<div><b>' + clE(c.label) + '</b><small>' + (m && m.pts != null ? (me ? "You" : clE(row.display_name)) + ": " + m.pts + " pts" : c.status === "done" ? "Played" : c.status === "live" ? "Under way" : "Still to play") +
' · round ' + (R.length - i) + ' of ' + R.length + '</small></div>' +
'<button class="cl-frarr" onclick="clFrStep(-1)"' + (i <= 0 ? " disabled" : "") + ' aria-label="A newer round">›</button></div>';
body += b4Sec("Round by round") + nav + (!k || !b ? '<div class="lgskel"></div>' : clFrRoundHTML(k, b, m, mine, me, row, L.id));
}
if(!me && clOwner(L.id)) body += '<button class="b4btn quiet cl-frkick" onclick="clKickAsk(\'' + clE(L.id) + '\',\'' + clE(row.user_id) + '\')">Remove ' + clE(row.display_name) + ' from the league</button>';
return b4Page({ title: me ? "Your rounds" : clStr(row.display_name), ctx: L.name, back: "clBack()", cls: clTitleCls(me ? "Your rounds" : row.display_name) + " cl-fr", body });
}
function clFrRoundHTML(k, b, m, mine, me, row, lid){
const F = k.fixtures || [], BF = {}, x = clArmX(k);
(b.fixtures || []).forEach(f => { BF[f.id] = f; });
if(!F.length) return '<div class="lgempty"><b>No matches on this round</b><span>They are added as soon as the fixtures are set.</span></div>';
const ids = m && Array.isArray(m.called_ids) ? m.called_ids.map(Number) : null;
const rows = F.map(f0 => {
const bf = BF[f0.id] || {}, f = Object.assign({}, f0, { status: bf.status || f0.status, ft: bf.ft || f0.ft, open: bf.open != null ? bf.open : f0.open, in: bf.in != null ? bf.in : f0.in });
const darts = clDF(f), H = clTeam(f.home), A = clTeam(f.away), nm = T => darts ? clSurname(T.name) : T.name;
const c = m && m.calls ? m.calls[f.id] : null, my = !me && mine && mine.calls ? mine.calls[f.id] : null;
const arm = !!m && m.armband != null && String(m.armband) === String(f.id), myArm = !me && !!mine && mine.armband != null && String(mine.armband) === String(f.id);
const fin = !!f.ft && (f.status === "finished" || f.status === "awarded"), open = clOpen(f);
const res = clStatusSay(f, k, darts) || (fin ? "Full time " + f.ft[0] + "–" + f.ft[1] : f.status === "live" || f.status === "paused" ? (darts ? "On now" : "Live")
: (darts ? "Session " : "Kick-off ") + clDay(f.ko));
const voidM = f.in === false || f.status === "cancelled" || f.status === "void";
let call, pts = "";
if(c){
call = (me ? "Your call " : "Called ") + '<b>' + c[0] + "–" + c[1] + '</b>' + (arm ? ' <span class="cl-c sm" title="Armband">C</span>' : "");
if(voidM) pts = '<span class="cl-frwhy">Void: no points</span>';
else if(c[2] != null) pts = '<span class="cl-frpts">' + clPtsSay(c[2], arm, x) + ' pts</span><span class="cl-frwhy">' + clE(clWhy(c[2], c[3], f, arm, x)) + '</span>';
else if(fin) pts = '<span class="cl-frwhy">Being scored</span>';
if(!open) pts += clRxHTML(lid, k.card.id, f.id, row.user_id, me);
} else if(open && !me){
const called = ids ? ids.includes(+f.id) : null;
const until = darts ? "the session starts" : "kick-off";
call = called === true ? "Called, hidden until " + until : called === false ? "No call yet" : "Calls are hidden until " + until;
} else call = open ? "No call yet" : "No call";
const yours = !me ? '<span class="cl-frmine">' + (my ? 'You <b>' + my[0] + "–" + my[1] + '</b>' + (myArm ? ' <span class="cl-c sm">C</span>' : "") + (my[2] != null && !voidM ? " · " + clPtsSay(my[2], myArm, x) + " pts" : "")
: open ? "You haven't called it" : "You didn't call it") + '</span>' : "";
return '<div class="cl-frm' + (voidM ? " void" : "") + (arm ? " armd" : "") + '"><div class="cl-frteams"><span>' + clSideIcon(f, "home", 20) + clE(nm(H)) + '</span><span class="v">v</span><span>' + clE(nm(A)) + clSideIcon(f, "away", 20) + '</span></div>' +
'<div class="cl-frres">' + clE(res) + '</div><div class="cl-frcall">' + call + pts + '</div>' + yours + '</div>';
}).join("");
const tot = m && m.pts != null ? '<p class="cl-sum">' + (me ? "Your" : clE(row.display_name) + (/s$/i.test(clStr(row.display_name)) ? "'" : "'s")) + ' points on ' + clE(k.card.label) + ': <b>' + m.pts + '</b>. A called-off match, or one moved out of the round, counts for nobody.</p>' : "";
return '<div class="b4card cream cl-frlist">' + rows + '</div>' + tot;
}
function clKickAsk(league, user){
audio();
const t = CL.table[league], r = t && (t.rows || []).find(x => String(x.user_id) === String(user)), name = r ? clStr(r.display_name) : "this player";
sheet('<h2>Remove ' + clE(name) + '?</h2><p class="pgsheetp">They come off ' + clE(t ? t.league.name : "the league") + '\'s table. Their calls stay theirs. ' +
'If they join again with the code, they come back with the points they had.</p>' +
'<div class="cl-two">' + b4Btn("Remove", "closeSheet();clKick('" + clE(league) + "','" + clE(user) + "')", "gold") + b4Btn("Keep", "closeSheet()", "dark") + '</div>');
}
async function clKick(league, user){
audio();
try{
const d = await clRpc("pl_kick", { p_league: league, p_member: user });
if(!d.ok) return toast(d.code === "not_owner" ? "Only whoever runs the league can remove a player." : "Couldn't remove them right now.", true);
toast("Taken off the table.");
CL.leagues = null; CL.tableAt[league] = 0;
await clLoadTable(league);
if(clV().s === "friend") clBack(); else clRedraw();
}catch(e){ toast("Couldn't remove them right now.", true); }
}
const CL_FIN = "ball4-pl-final", CL_LAST = "ball4-pl-last";
const clList = a => a.length < 2 ? (a[0] || "") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
const clUuid = s => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clStr(s));
const clCallLink = () => typeof ballLink === "function" ? ballLink("callit") : clSite() + "?go=callit&from=share";
async function clFinLoad(force){
if(CL.finOk === false) return;
if(!force && !clOnce("fin", 120000)) return;
try{ const d = await clRpc("pl_my_finals"); if(d && d.ok){ CL.finOk = true; CL.fin = d.finals || []; clRedraw(); } }
catch(e){ if(clQtNoFn(e)){ CL.finOk = false; clRedraw(); } }
}
function clFinals(){
if(CL.finOk) return CL.fin || [];
const q = CL.champ;
if(!q || !q.settled) return [];
return clDartsLeagues().filter(l => l.series === q.series)
.map(l => ({ league: l.id, name: l.name, series: l.series, series_name: l.series_name, members: l.members, pos: l.pos, pts: l.pts, champions: null, ended: null }));
}
const clFinOf = id => clFinals().find(f => String(f.league) === String(id)) || null;
const clFinSeen = () => { try{ return JSON.parse(localStorage.getItem(CL_FIN)) || {}; }catch(e){ return {}; } };
function clFinSeenPut(id){ try{ const s = clFinSeen(); s[id] = Date.now(); localStorage.setItem(CL_FIN, JSON.stringify(s)); }catch(e){} }
function clFinChamps(f){
if(f.champions) return f.champions;
const t = CL.table[f.league];
if(!t && clOnce("table:" + f.league, 15000)) clLoadTable(f.league);
return t ? (t.rows || []).filter(r => r.pos === 1) : [];
}
const clChampSay = (champs, won) => !champs.length ? "It's all over" : won && champs.length === 1 ? "You won it!"
: clList(champs.map(c => c.me ? "You" : clStr(c.display_name))) + (champs.length > 1 ? " share the title" : " won it");
function clFinalHTML(){
const seen = clFinSeen(), f = clFinals().find(x => !seen[x.league]);
if(!f) return "";
const champs = clFinChamps(f), won = champs.some(c => c.me), dz = clDarts(f.series);
const pos = +f.pos || 0, n = +f.members || 0, pts = +f.pts || 0;
return '<div class="b4card dark cl-next cl-final"><span class="cl-kick">' + (dz ? clDartsIco() + " The Worlds are over" : "Final whistle") + ' · ' + clE(f.name) + '</span>' +
(champs.length ? '<div class="cl-fincrests">' + champs.slice(0, 3).map(c => clCrest(c, 52)).join("") + '<span class="cl-fintro">' + ico("trophy") + '</span></div>' : "") +
'<h2>' + clE(clChampSay(champs, won)) + '</h2>' +
'<p class="cl-when">' + (pos ? (won ? "Champion" + (champs.length > 1 ? "s" : "") + " of " + clE(f.name) + " with " + pts + " pts." : "You finished " + ordinal(pos) + (n ? " of " + n : "") + " with " + pts + " pts.") : "The final table is in.") +
' The honours and the whole table are waiting.</p>' +
b4Btn("See the final table ›", "clFinalGo('" + clE(f.league) + "')") +
'<button class="cl-also" onclick="clFinalLater(\'' + clE(f.league) + '\')">Later: it stays under the league</button></div>';
}
function clFinalGo(id){ clFinSeenPut(id); clGo("final", { league: id, from: clV() }); clFinLeague(id, true); }
function clFinalLater(id){ audio(); clFinSeenPut(id); render(); }
async function clFinLeague(id, force){
CL.final = CL.final || {};
if(!force && CL.final[id] && Date.now() - (CL.final[id].at || 0) < CL_STALE) return;
if(CL.finOk !== false){
try{ const d = await clRpc("pl_league_final", { p_league: id }); if(d && d.ok){ d.at = Date.now(); CL.final[id] = d; CL.finOk = true; clRedraw(); return; } }
catch(e){ if(clQtNoFn(e)) CL.finOk = false; }
}
if(force || !CL.table[id]) await clLoadTable(id);
if(!CL.champ) clChampLoad(true);
clRedraw();
}
function clFinData(id){
const d = CL.final && CL.final[id];
if(d) return d;
const t = CL.table[id];
if(!t) return null;
const rows = t.rows || [], dz = clDarts(t.league.series), lg = (CL.leagues || []).find(l => l.id === id) || {};
const best = k => { const n = rows.reduce((m, r) => Math.max(m, +r[k] || 0), 0); return n > 0 ? { n, who: rows.filter(r => (+r[k] || 0) === n).slice(0, 3) } : null; };
const q = CL.champ, W = dz && q && q.settled ? clChampP(q.winner) : null;
return { ok: true, local: true, over: !!clFinOf(id), sport: dz ? "darts" : "football", winner: W ? { key: W.key, name: W.name, flag: W.flag } : null,
league: Object.assign({ series_name: lg.series_name }, t.league), rows, honours: { exact: best("exact"), crowns: best("crowns"), round: null, armband: null } };
}
const clWho = h => clList(((h && h.who) || []).map(w => w.me ? "You" : clStr(w.display_name)));
function clHonours(d){
const H = d.honours || {}, dz = d.sport === "darts" || clDarts(d.league.series);
const one = (lab, h, val, sub) => h ? '<div class="cl-hon"><small>' + lab + '</small><b>' + clE(clWho(h)) + '</b><span class="v">' + val + '</span>' + (sub ? '<span class="s">' + sub + '</span>' : "") + '</div>' : "";
const w0 = h => (h && h.who && h.who[0]) || {};
const out = one(dz ? "Most exact sets" : "Most exact scores", H.exact, H.exact ? H.exact.n : "") +
one("Best round", H.round, H.round ? H.round.n + " pts" : "", H.round && w0(H.round).label ? "on " + clE(w0(H.round).label) : "") +
one("Best armband", H.armband, H.armband ? H.armband.n + " pts" : "", H.armband && w0(H.armband).match ? clE(w0(H.armband).match) + (w0(H.armband).label ? " · " + clE(w0(H.armband).label) : "") : "") +
one("Most round wins", H.crowns, H.crowns ? H.crowns.n : "");
return out ? b4Sec("The honours") + '<div class="b4card cream cl-hons">' + out + '</div>' : "";
}
function clFinalPage(v){
const d = clFinData(v.league);
if(!d){
if(!CL.err && clOnce("final:" + v.league, 10000)) clFinLeague(v.league);
return b4Page({ title: "Final table", ctx: CL.err || "Loading…", back: "clBack()", cls: "clpage", body: CL.err ? "" : '<div class="lgskel"></div>' });
}
if(!d.local && Date.now() - (d.at || 0) > CL_STALE && clOnce("final:" + v.league, 15000)) clFinLeague(v.league, true);
const L = d.league, rows = d.rows || [], me = rows.find(r => r.me), champs = rows.filter(r => r.pos === 1), won = champs.some(c => c.me);
const sname = clSeriesName(L.series, L.series_name), over = !!d.over;
const hero = '<div class="b4card dark cl-next cl-finhero"><span class="cl-kick">' + clE(sname) + (over ? " · the final table" : " · the table so far") + '</span>' +
(champs.length ? '<div class="cl-fincrests">' + champs.slice(0, 3).map(c => clCrest(c, 60)).join("") + '<span class="cl-fintro">' + ico("trophy") + '</span></div>' : "") +
'<h2>' + clE(over ? clChampSay(champs, won) : champs.length ? clList(champs.map(c => c.me ? "You" : clStr(c.display_name))) + " on top" : L.name) + '</h2>' +
'<p class="cl-when">' + (champs.length ? (over ? "Champion" + (champs.length > 1 ? "s" : "") + " of " : "Leading ") + clE(L.name) + " · " + champs[0].pts + " pts" : "") + '</p>' +
(me && !(won && over) ? '<p class="cl-finme">' + (over ? "You finished " : "You're ") + '<b>' + ordinal(me.pos) + '</b> of ' + rows.length + ' with ' + me.pts + ' pts.</p>' : "") +
(d.winner ? '<p class="cl-finw">' + clFlag(d.winner, 16) + '<span>The Worlds\' champion: <b>' + clE(d.winner.name) + '</b></span></p>' : "") + '</div>';
const table = b4Sec("The table") + '<div class="b4card cream cl-fintable">' + rows.map(r => '<button class="cl-finrow' + (r.me ? " me" : "") + (r.pos === 1 ? " top" : "") + '" onclick="clFrGo(\'' + clE(L.id) + '\',\'' + clE(r.user_id) + '\')">' +
'<span class="p">' + r.pos + '</span>' + clCrest(r, 28) + '<b>' + clE(r.me ? clStr(r.display_name) + " (you)" : r.display_name) + '</b><span class="pts">' + r.pts + '<small> pts</small></span></button>').join("") + '</div>';
const btns = '<div class="cl-finbtns">' + b4Btn("Share ›", "clFinalShare('" + clE(L.id) + "')") + b4Btn("Share the table as a picture", "clTableShare('" + clE(L.id) + "')", "dark") +
(me ? b4Btn("Every round, match by match", "clFrGo('" + clE(L.id) + "','" + clE(me.user_id) + "')", "dark") : "") + '</div>';
return b4Page({ title: over ? "Final table" : "The table", ctx: L.name, back: "clBack()", cls: "clpage cl-finpage", body: hero + btns + clHonours(d) + table });
}
function clFinalText(id){
const d = clFinData(id);
if(!d) return "Call It on BALL: " + clCallLink();
const L = d.league, rows = d.rows || [], me = rows.find(r => r.me), champs = rows.filter(r => r.pos === 1), H = d.honours || {}, dz = d.sport === "darts" || clDarts(L.series);
const nm = r => clStr(r.display_name);
const lines = [clStr(L.name) + " · " + clSeriesName(L.series, L.series_name) + (d.over ? ": the final table" : ": the table")];
if(champs.length) lines.push((d.over ? "Champion" + (champs.length > 1 ? "s" : "") + ": " : "Top: ") + clList(champs.map(nm)) + ", " + champs[0].pts + " pts");
const rest = rows.filter(r => r.pos > 1 && r.pos <= 3).map(r => r.pos + ". " + nm(r) + " " + r.pts);
if(rest.length) lines.push(rest.join(" · "));
if(me && me.pos > 3) lines.push("Me: " + ordinal(me.pos) + " on " + me.pts);
const hs = [];
if(H.exact) hs.push((dz ? "Most exact sets: " : "Most exact scores: ") + clWho(H.exact) + " (" + H.exact.n + ")");
if(H.round) hs.push("Best round: " + clWho(H.round) + ", " + H.round.n + " pts");
if(hs.length) lines.push(hs.join(". ") + ".");
lines.push((dz ? "Call the darts" : "Call the scores") + " on BALL: " + clCallLink());
return lines.join("\n");
}
function clFinalShare(id){ audio(); clTlm("pl-final"); return clShareText(clFinalText(id)); }
const clLast = () => { try{ return JSON.parse(localStorage.getItem(CL_LAST)) || {}; }catch(e){ return {}; } };
function clSinceTake(league){
const t = CL.table[league];
if(!t || !Array.isArray(t.rows)) return;
CL.sinceAt = CL.sinceAt || {}; CL.since = CL.since || {};
if(CL.sinceAt[league]) return;
CL.sinceAt[league] = Date.now();
const all = clLast(), was = all[league], rows = t.rows, me = rows.find(r => r.me);
const snap = { at: Date.now(), r: {} };
rows.forEach(r => { if(r.user_id != null) snap.r[r.user_id] = [+r.pos || 0, +r.pts || 0, +r.exact || 0]; });
all[league] = snap;
const keys = Object.keys(all);
if(keys.length > 30) keys.sort((a, b) => (all[a].at || 0) - (all[b].at || 0)).slice(0, keys.length - 30).forEach(k => delete all[k]);
try{ localStorage.setItem(CL_LAST, JSON.stringify(all)); }catch(e){}
if(!was || !was.r || !me) return;
const old = was.r[me.user_id] || null, W = u => was.r[u] || null;
const d = { at: was.at, pos: +me.pos || 0, was: old ? old[0] : null, gain: old ? (+me.pts || 0) - old[1] : 0, myEx: old ? (+me.exact || 0) - old[2] : 0,
ex: rows.filter(r => !r.me && W(r.user_id) && (+r.exact || 0) > W(r.user_id)[2]).map(r => ({ name: clStr(r.display_name), n: (+r.exact || 0) - W(r.user_id)[2] })),
past: old ? rows.filter(r => !r.me && W(r.user_id) && W(r.user_id)[0] > old[0] && +r.pos < +me.pos).map(r => clStr(r.display_name)) : [] };
const any = (d.was != null && d.was !== d.pos) || d.gain > 0 || d.myEx > 0 || d.ex.length > 0;
if(any) CL.since[league] = d;
else if(CL.since[league] && Date.now() - CL.since[league].kept > 600000) delete CL.since[league];
if(CL.since[league] && any) CL.since[league].kept = Date.now();
}
function clSinceLoad(){
(CL.leagues || []).filter(l => +l.members > 1).slice(0, 4).forEach(l => {
if((!CL.table[l.id] || Date.now() - (CL.tableAt[l.id] || 0) > 300000) && clOnce("since:" + l.id, 60000)) clLoadTable(l.id);
});
}
function clNotCalled(l){
const c = (CL.cards || []).filter(x => x.series === l.series && x.open > 0 && x.next_lock).sort((a, b) => a.next_lock - b.next_lock)[0];
const b = c && CL.board[l.id + ":" + c.card];
if(!b || !b.members) return "";
const not = b.members.filter(m => !m.me && !m.called).map(m => clStr(m.display_name));
if(!not.length) return "";
return clE(not.length > 3 ? not.slice(0, 2).join(", ") + " and " + (not.length - 2) + " more" : clList(not)) + (not.length === 1 ? " hasn't" : " haven't") + " called " + clE(c.label) + " yet";
}
function clSinceHTML(){
const S = CL.since || {}, L = (CL.leagues || []).filter(l => S[l.id]);
if(!L.length) return "";
const at = Math.min.apply(null, L.map(l => S[l.id].at || Date.now()));
return '<div class="b4card cream cl-since"><span class="cl-kick">Since you were last here · ' + clE(clDay(at)) + '</span>' + L.map(l => {
const d = S[l.id], dz = clDarts(l.series), up = d.was != null && d.was !== d.pos;
const head = up ? "You're " + (d.pos < d.was ? "up " : "down ") + Math.abs(d.was - d.pos) + (Math.abs(d.was - d.pos) === 1 ? " place" : " places") + " to " + ordinal(d.pos)
: "You're still " + ordinal(d.pos);
const sub = [];
if(d.past.length) sub.push(clE(clList(d.past.slice(0, 3))) + " went past you");
const ex = (d.myEx > 0 ? [{ name: "You", n: d.myEx }] : []).concat(d.ex);
if(ex.length) sub.push((dz ? "Exact sets: " : "Exact scores: ") + ex.slice(0, 4).map(e => clE(e.name) + (e.n > 1 ? " ×" + e.n : "")).join(", ") + (ex.length > 4 ? " and more" : ""));
const nc = clNotCalled(l);
if(nc) sub.push(nc);
return '<button class="cl-sincerow" onclick="clGo(\'table\',{league:\'' + clE(l.id) + '\'})"><span class="m"><b>' + clE(l.name) + '</b><span>' + head + (d.gain > 0 ? ' · +' + d.gain + ' pts' : "") + '</span>' +
(sub.length ? '<small>' + sub.join(". ") + '.</small>' : "") + '</span><span class="chev">›</span></button>';
}).join("") + '</div>';
}
function clDeepTake(href){
let from = href;
try{ if(!from) from = location.href; }catch(e){ return false; }
const parts = clStr(from).split("#"), qs = (parts[0].split("?")[1] || "").split("&").filter(Boolean), P = {};
qs.forEach(kv => { const i = kv.indexOf("="), k = i < 0 ? kv : kv.slice(0, i); try{ P[k] = decodeURIComponent((i < 0 ? "" : kv.slice(i + 1)).replace(/\+/g, " ")); }catch(e){ P[k] = ""; } });
const s = P.cl;
if(!s || typeof LEAGUE_VIEW === "undefined" || !LEAGUE_VIEW || LEAGUE_VIEW.seg !== "callit" || clBlocked()) return false;
const lg = clStr(P.lg), who = clStr(P.u);
if(!href){
const keep = qs.filter(kv => !/^(cl|lg|u)(=|$)/.test(kv)).join("&");
try{ const H = b4Hist() || history; H.replaceState(H.state, "", location.pathname + (keep ? "?" + keep : "") + (parts[1] ? "#" + parts[1] : "")); }catch(e){}
}
if(!clUuid(lg)) return false;
if(s === "friend" && clUuid(who)){ LEAGUE_VIEW.cl = { s: "friend", league: lg, user: who, i: 0, from: null }; clFrLoad(LEAGUE_VIEW.cl); }
else if(s === "final"){ clFinSeenPut(lg); LEAGUE_VIEW.cl = { s: "final", league: lg, from: null }; clFinLeague(lg); }
else if(s === "table") LEAGUE_VIEW.cl = { s: "table", league: lg, from: null };
else return false;
CL.err = null;
return true;
}
const CL_RX = [
["fire", "Fire", '<path d="M12 21.5c3.9 0 6.5-2.7 6.5-6.4 0-3.6-2.4-5.6-3.6-9.1-1.6 1.6-2.4 3.4-2.4 5.2-1-.9-1.6-2.2-1.7-3.7-2.4 2-5.3 4.9-5.3 7.6 0 3.7 2.6 6.4 6.5 6.4z"/>'],
["clap", "Nice one", '<path d="M7 11.5V6.8a1.4 1.4 0 0 1 2.8 0v4M9.8 10.5V5.4a1.4 1.4 0 0 1 2.8 0v5M12.6 10.3V6.4a1.4 1.4 0 0 1 2.8 0v5.8M15.4 12.2v-1.7a1.4 1.4 0 0 1 2.8 0v3.3c0 4-2.7 6.7-6.3 6.7-2.6 0-4.3-1.3-5.6-3.4L4.2 13.4a1.4 1.4 0 0 1 2.3-1.6L7 12.6"/>'],
["laugh", "Ha", '<circle cx="12" cy="12" r="9"/><path d="M7.8 13.2c.7 2.2 2.3 3.6 4.2 3.6s3.5-1.4 4.2-3.6z"/><path d="M8.3 9.6l1.7.9M15.7 9.6l-1.7.9"/>'],
["ouch", "Ouch", '<circle cx="12" cy="12" r="9"/><path d="M8 15.6l2-1.2 2 1.2 2-1.2 2 1.2"/><path d="M8.6 9.4h2M13.4 9.4h2"/>'] ];
const clRxIco = p => '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
async function clRxLoad(league, card, force){
if(CL.rxOk === false || !league || card == null) return;
CL.rx = CL.rx || {};
const key = league + ":" + card;
if(!force && CL.rx[key] && Date.now() - (CL.rx[key].at || 0) < CL_STALE) return;
try{ const d = await clRpc("pl_card_reactions", { p_league: league, p_card: +card }); if(d && d.ok){ CL.rxOk = true; CL.rx[key] = { at: Date.now(), r: d.reactions || {} }; } }
catch(e){ if(clQtNoFn(e)) CL.rxOk = false; }
}
function clRxHTML(league, card, fid, target, own){
if(!CL.rxOk || !league) return "";
const box = (CL.rx || {})[league + ":" + card], R = (box && box.r && box.r[fid + ":" + target]) || {};
if(own){
const has = CL_RX.filter(x => +R[x[0]] > 0);
return has.length ? '<span class="cl-rx ro">' + has.map(x => '<span class="cl-rxb" role="img" aria-label="' + x[1] + ': ' + (+R[x[0]]) + '">' + clRxIco(x[2]) + '<small>' + (+R[x[0]]) + '</small></span>').join("") + '</span>' : "";
}
return '<span class="cl-rx" role="group" aria-label="React to this call">' + CL_RX.map(x => '<button class="cl-rxb' + (R.mine === x[0] ? " on" : "") + '" aria-pressed="' + (R.mine === x[0]) + '" aria-label="' + x[1] + '"' +
' onclick="clReact(\'' + clE(league) + '\',' + (+card) + ',' + (+fid) + ',\'' + clE(target) + '\',\'' + x[0] + '\')">' + clRxIco(x[2]) + (+R[x[0]] ? '<small>' + (+R[x[0]]) + '</small>' : "") + '</button>').join("") + '</span>';
}
async function clReact(league, card, fid, target, e){
audio();
try{ haptic("select"); }catch(x){}
CL.rx = CL.rx || {};
const key = league + ":" + card, box = CL.rx[key] = CL.rx[key] || { at: Date.now(), r: {} }, k = fid + ":" + target;
const before = Object.assign({}, box.r[k] || {}), R = Object.assign({}, before), was = R.mine;
if(was) R[was] = Math.max(0, (+R[was] || 0) - 1);
if(was !== e){ R[e] = (+R[e] || 0) + 1; R.mine = e; } else delete R.mine;
box.r[k] = R; clRedraw();
try{
const d = await clRpc("pl_react", { p_league: league, p_fixture: +fid, p_target: target, p_emoji: e });
if(d && d.ok) box.r[k] = Object.assign({}, d.counts || {}, d.mine ? { mine: d.mine } : {});
else{ box.r[k] = before; toast(d && d.code === "slow_down" ? "Easy now. Try again in a minute." : "Couldn't send that right now.", true); }
}catch(x){ box.r[k] = before; toast("Couldn't send that right now.", true); }
clRedraw();
}
function clQtFrGo(league, user){ clGo("qtfr", { league, user, tab: (clV().qtab === "season" ? "season" : "week"), from: clV() }); clQtFrLoad(league, user); }
async function clQtFrLoad(league, user){
const key = league + ":" + user;
try{
const d = await clRpc("qt_player", { p_league: league, p_user: user });
const good = !!(d.ok && d.player);
CL.qtp[key] = good ? { d, at: Date.now() } : { at: Date.now(), err: d.code || "off" };
if(good) CL.qtpOk = true;
}catch(e){ CL.qtp[key] = { at: Date.now(), err: clQtNoFn(e) ? "soon" : "off" }; if(clQtNoFn(e)) CL.qtpOk = false; }
clRedraw();
}
function clQtProbe(league, me){
if(CL.qtpOk !== null || !me || !clOnce("qtp:probe", 60000)) return;
clQtFrLoad(league, me);
}
function clQtFrTab(k){ audio(); const v = clV(); v.tab = k === "season" ? "season" : "week"; render(); }
function clQtFrPage(v){
const S = CL.qtp[v.league + ":" + v.user], L = (CL.table[v.league] || {}).league || (CL.leagues || []).find(l => l.id === v.league) || {};
if((!S || Date.now() - (S.at || 0) > CL_STALE) && clOnce("qtp:" + v.league + ":" + v.user, 10000)) clQtFrLoad(v.league, v.user);
if(!S || !S.d) return b4Page({ title: "Quiz points", ctx: L.name || "", back: "clBack()", cls: "clpage", body: S && S.err ? '<div class="lgempty"><b>' +
(S.err === "not_found" ? "Not on this table" : "Not available right now") + '</b><span>' + (S.err === "not_found" ? "They aren't in the league any more, or play as a guest." : "Check the connection and try again.") + '</span></div>' : '<div class="lgskel"></div>' });
const d = S.d, P = d.player || {}, me = !!P.me, tab = v.tab === "season" ? "season" : "week", X = d[tab] || {};
const title = me ? "Your quiz points" : clStr(P.display_name);
const chips = '<div class="cl-qtchips" role="group" aria-label="Which span">' + [["week", "This week"], ["season", "Season"]].map(x =>
'<button class="tapchip" aria-pressed="' + (tab === x[0]) + '" onclick="clQtFrTab(\'' + x[0] + '\')">' + x[1] + '</button>').join("") + '</div>';
const n = +X.played || 0;
const head = '<div class="b4card dark cl-frhead"><div class="cl-frwho">' + clCrest(P, 44) + '<div><b>' + clE(me ? "You" : P.display_name) + '</b><small>' +
nf(+X.pts || 0) + ' pts · ' + n + ' game' + (n === 1 ? "" : "s") + ' · ' + nf(+X.daily || 0) + ' from the Daily three</small></div></div></div>';
const G = Array.isArray(X.games) ? X.games : [], Rc = Array.isArray(X.recent) ? X.recent : [];
if(!G.length) return b4Page({ title, ctx: L.name || "", back: "clBack()", cls: clTitleCls(title) + " cl-fr",
body: chips + head + '<div class="lgempty"><b>No games ' + (tab === "week" ? "this week" : "this season") + ' yet</b><span>Every game finished while signed in counts, from the day they joined the league.</span></div>' });
const games = '<div class="b4card cream cl-frlist">' + G.map(g => '<div class="cl-frg"><b>' + clE(clTgGame(g.game)) + '</b><small>' + (+g.n || 0) + ' game' + ((+g.n || 0) === 1 ? "" : "s") +
((+g.wins || 0) ? ' · ' + g.wins + ' won' : "") + '</small><span class="cl-frpts">' + nf(+g.pts || 0) + ' pts</span></div>').join("") + '</div>';
const res = r => r.result === "W" ? "Won" : r.result === "D" ? "Drew" : r.result === "L" ? "Lost" : r.score != null && r.of ? r.score + " of " + r.of : r.score != null ? String(r.score) : "";
const recent = Rc.length ? b4Sec("Last games") + '<div class="b4card cream cl-frlist">' + Rc.map(r => '<div class="cl-frg"><b>' + clE(clTgGame(r.game)) + (r.three ? ' <span class="cl-tag ghost">Daily</span>' : "") + '</b><small>' +
clE(clTgWhen(r.at)) + (res(r) ? ' · ' + clE(res(r)) : "") + '</small><span class="cl-frpts">' + nf(+r.pts || 0) + ' pts</span></div>').join("") + '</div>' : "";
return b4Page({ title, ctx: L.name || "", back: "clBack()", cls: clTitleCls(title) + " cl-fr",
body: chips + head + b4Sec("By game") + games + recent +
stdNotesHTML('<p><b>Points</b> are the XP of every game finished while signed in, ' + (tab === "week" ? "Monday to Sunday, Amsterdam time" : "from 1 July") + ', counted from the day they joined the league.</p>') });
}
const clSeen = () => { try{ return JSON.parse(localStorage.getItem(CL_SEEN)) || {}; }catch(e){ return {}; } };
function clSeenPut(fid){ try{ const s = clSeen(); s[fid] = 1; const k = Object.keys(s); if(k.length > 400) k.slice(0, k.length - 400).forEach(x => delete s[x]); localStorage.setItem(CL_SEEN, JSON.stringify(s)); }catch(e){} }
function clRevealBanner(){
const seen = clSeen();
let t = null, lg = null, f = null;
(CL.cards || []).forEach(c => {
const l = (CL.leagues || []).find(x => x.series === c.series), b = l && CL.board[l.id + ":" + c.card];
if(!b) return;
const g = (b.fixtures || []).filter(x => !x.open && x.league && x.league.n && !seen[x.id] && clF(c.card).some(y => +y.id === +x.id)).sort((x, y) => y.ko - x.ko)[0];
if(g && (!f || g.ko > f.ko)){ t = c; lg = l; f = g; }
});
const full = f && (clF(t.card).find(x => +x.id === +f.id) || null);
if(!f || !full) return "";
return '<button class="cl-banner" onclick="clReveal(\'' + lg.id + '\',' + t.card + ',' + f.id + ')"><span class="cl-kick">The calls are in · ' + clE(lg.name) + '</span>' +
'<b>' + clE(clTeam(full.home).name) + ' v ' + clE(clTeam(full.away).name) + '</b><small>See what everyone called ›</small></button>' +
(clCardDone(t.card) ? '<button class="b4btn quiet cl-sharetable" onclick="clTableShare(\'' + lg.id + '\')">Share the table</button>' : "");
}
function clReveal(league, card, fid){
clGo("reveal", { league, card, fid, from: clV() });
clSeenPut(fid);
if(!CL.board[league + ":" + card] || Date.now() - (CL.board[league + ":" + card].at || 0) > 30000) clLoadBoard(league, card);
if(!CL.card[card]) clLoadCard(card, true);
}
function clRevealPage(v){
const b = CL.board[v.league + ":" + v.card], k = CL.card[v.card];
const fx = k && (k.fixtures || []).find(x => +x.id === +v.fid), bf = b && (b.fixtures || []).find(x => +x.id === +v.fid);
if(!b || !fx) return b4Page({ title: "The calls are in", ctx: "Loading…", back: "clBack()", cls: "clpage clmoment", body: '<div class="lgskel"></div>' });
const H = clTeam(fx.home), A = clTeam(fx.away), ft = bf && bf.ft, st = (bf && bf.status) || fx.status;
const cc = clPair(H, A), hc = cc[0].data, ac = cc[1].data;
const dk = clDF(fx);
const side = (T, t, c) => dk ? { name: clSurname(T.name), short: clSurname(T.name).slice(0, 3).toUpperCase(), flag: t && t.flag ? "assets/natflags/" + t.flag + ".png" : null, club: null }
: { name: T.name, short: T.code, flag: clPatchURL(t), club: T.own ? T : null };
const label = st === "finished" || st === "awarded" ? "Full time" : st === "paused" ? "Half time" : st === "live" ? "Live" + (bf && bf.min ? " " + bf.min + "'" : "")
: st === "postponed" ? "Postponed" : st === "void" || st === "cancelled" ? "Called off" : (dk ? "Session " : "Kick-off ") + clTime(fx.ko);
const score = b4Score({ home: side(H, fx.home, hc), away: side(A, fx.away, ac), score: ft ? [ft[0], ft[1]] : ["", ""], label });
const ms = (b.members || []).slice().sort((x, y) => (y.me ? 1 : 0) - (x.me ? 1 : 0));
const cards = ms.map((m, j) => {
const c = m.calls && m.calls[v.fid], arm = String(m.armband) === String(v.fid);
return '<div class="cl-flip' + (clReduced() ? " open" : "") + (m.me ? " me" : "") + '" style="animation-delay:' + (.35 + j * .38).toFixed(2) + 's">' +
'<div class="cl-face">' + clCrest(m, 30) + '<b>' + (c ? c[0] + "–" + c[1] : "–") + (arm ? '<span class="cl-c sm">C</span>' : "") + '</b><small>' + clE(m.me ? "You" : m.display_name) + '</small></div></div>';
}).join("");
const sp = bf && bf.league, tot = sp ? Math.max(1, sp.n) : 1;
const split = sp && sp.n ? '<div class="cl-split" role="img" aria-label="' + sp.h + ' for ' + clE(H.name) + ', ' + sp.d + ' for a draw, ' + sp.a + ' for ' + clE(A.name) + '">' +
(sp.h ? '<span style="flex:' + sp.h + ';background:' + hc + ';color:' + clInk(hc) + '">' + sp.h + '</span>' : "") + (sp.d ? '<span class="d" style="flex:' + sp.d + '">' + sp.d + '</span>' : "") +
(sp.a ? '<span style="flex:' + sp.a + ';background:' + ac + ';color:' + clInk(ac) + '">' + sp.a + '</span>' : "") + '</div>' +
'<div class="cl-splitlab"><span>' + clE(H.name) + '</span>' + (dk ? "" : '<span>Draw</span>') + '<span>' + clE(A.name) + '</span></div>' : "";
const lines = clBanter(ms, v.fid, H.name, A.name, tot);
return b4Page({ title: "The calls are in", ctx: clDay(fx.ko) + " · " + clStr(((CL.leagues || []).find(l => l.id === v.league) || {}).name), back: "clBack()", cls: "clpage clmoment",
body: score + '<div class="cl-flips">' + cards + '</div>' + split + (lines.length ? '<div class="cl-banter">' + lines.map(l => '<p>' + l + '</p>').join("") + '</div>' : "") +
b4Btn("Back to the round ›", "clBack()") +
'<button class="b4btn quiet" onclick="clRevealShare(\'' + v.league + '\',' + v.card + ',' + v.fid + ')">Share this</button>' });
}
function clPatchURL(t){
const T = clTeam(t), ident = T.own || (T.slug ? null : { name: T.name, code: T.code, c1: "#5a6470", c2: "#ffffff", p: "plain" });
return ident ? crestURL(T.slug || "pl|" + T.key, "patch", 66, ident) : null;
}
function clBanter(ms, fid, Hn, An, n){
const who = m => m.me ? "You" : clE(m.display_name), out = [];
const has = ms.filter(m => m.calls && m.calls[fid]), res = c => c[0] > c[1] ? "h" : c[0] < c[1] ? "a" : "d";
const by = { h: [], d: [], a: [] };
has.forEach(m => by[res(m.calls[fid])].push(m));
const name = { h: clE(Hn), d: "a draw", a: clE(An) };
["h", "d", "a"].forEach(r => { if(by[r].length === has.length && has.length >= 3) out.push("All " + has.length + " say " + name[r] + ". Someone's going to look clever."); });
["h", "d", "a"].forEach(r => { if(by[r].length === 1 && has.length >= 3) out.push(who(by[r][0]) + (by[r][0].me ? " are" : " is") + " the only one backing " + name[r] + "."); });
const big = has.find(m => { const c = m.calls[fid]; return c[0] + c[1] >= 5 || Math.abs(c[0] - c[1]) >= 3; });
if(big){ const c = big.calls[fid]; out.push(who(big) + " goes big: " + c[0] + "–" + c[1] + "."); }
const arm = ms.filter(m => String(m.armband) === String(fid));
if(arm.length) out.push(arm.slice(0, 2).map(who).join(" and ") + (arm.length > 2 ? " and " + (arm.length - 2) + " more" : "") + " put the armband on it.");
const miss = ms.filter(m => !(m.calls && m.calls[fid]));
if(miss.length && miss.length < ms.length) out.push(miss.slice(0, 2).map(who).join(" and ") + (miss.length > 2 ? " and others" : "") + " forgot this one.");
return out.slice(0, 3);
}
const CL_COMPS = [
{ id: "fb.DED", name: "Eredivisie", short: "ERE", nick: "Eredivisie", group: "Netherlands", cc: "nl" },
{ id: "fb.PL", name: "Premier League", short: "EPL", nick: "Premier League", group: "Big five", cc: "gb" },
{ id: "fb.CL", name: "Champions League", short: "UCL", nick: "Champions", group: "Europe", cc: "eu", cup: true },
{ id: "fb.PD", name: "LaLiga", short: "LIG", nick: "LaLiga", group: "Big five", cc: "es" },
{ id: "fb.SA", name: "Serie A", short: "SEA", nick: "Serie A", group: "Big five", cc: "it" },
{ id: "fb.BL1", name: "Bundesliga", short: "BUN", nick: "Bundesliga", group: "Big five", cc: "de" },
{ id: "fb.FL1", name: "Ligue 1", short: "LI1", nick: "Ligue 1", group: "Big five", cc: "fr" },
{ id: "fb.NL2", name: "Eerste Divisie", short: "EED", nick: "Eerste Divisie", group: "Netherlands", cc: "nl" },
{ id: "fb.BE1", name: "Belgian Pro League", short: "BPL", nick: "Pro League", group: "More", cc: "be" },
{ id: "fb.ELC", name: "Championship", short: "CHA", nick: "Championship", group: "More", cc: "gb" },
{ id: "fb.PPL", name: "Primeira Liga", short: "PPL", nick: "Primeira", group: "More", cc: "pt" },
{ id: "fb.SPL", name: "Scottish Premiership", short: "SPL", nick: "Scotland", group: "More", cc: "sct" },
{ id: "fb.TSL", name: "Süper Lig", short: "TSL", nick: "Süper Lig", group: "More", cc: "tr" },
{ id: "fb.EL", name: "Europa League", short: "UEL", nick: "Europa", group: "Europe", cc: "eu", cup: true },
{ id: "fb.ECL", name: "Conference League", short: "UCO", nick: "Conference", group: "Europe", cc: "eu", cup: true },
{ id: "fb.SSL", name: "Swiss Super League", short: "SSL", nick: "Swiss", group: "More", cc: "ch" },
{ id: "fb.AUT", name: "Austrian Bundesliga", short: "AUT", nick: "Austria", group: "More", cc: "at" },
{ id: "fb.DEN", name: "Danish Superliga", short: "DEN", nick: "Denmark", group: "More", cc: "dk" } ];
const CL_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const CL_DAYNAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const clPlayed = x => (x.st === "finished" || x.st === "awarded") && !!x.ft;
const clPts = n => n + (n === 1 ? " pt" : " pts");
async function clMcLoad(comp){
const sb = sbClient();
if(!sb || !sb.from) throw new Error("no server");
const r = await sb.from("pl_fixtures").select("id,season,matchday,stage,kickoff_at,status,home_key,home_name,away_key,away_name,ft_home,ft_away,minute,ending,final_home,final_away").eq("competition_id", comp);
if(r.error) throw r.error;
const all = r.data || [], season = all.map(x => x.season).sort().pop();
const rows = all.filter(x => x.season === season).map(x => ({ id: x.id, md: x.matchday, stg: x.stage, ko: Date.parse(x.kickoff_at), st: x.status,
h: { key: x.home_key, name: x.home_name }, a: { key: x.away_key, name: x.away_name },
ft: x.ft_home != null && x.ft_away != null ? [x.ft_home, x.ft_away] : null, min: x.minute,
end: x.ending || null, fin: x.final_home != null && x.final_away != null ? [x.final_home, x.final_away] : null })).sort((p, q) => p.ko - q.ko || p.id - q.id);
CL.mc[comp] = { rows, season, at: Date.now(), table: clMcTable(rows) };
return CL.mc[comp];
}
function clMcNeed(comp){
const m = CL.mc[comp];
if((!m || Date.now() - m.at > 5 * 60e3) && clOnce("mc:" + comp, m ? 60000 : 15000))
clMcLoad(comp).then(() => { CL.mcErr = null; clRedraw(); }, () => { if(!CL.mc[comp]){ CL.mcErr = "Not available right now."; clRedraw(); } });
return m || null;
}
function clMcTable(rows){
const t = {}, league = rows.filter(x => x.md != null);
const team = s => t[s.key] || (t[s.key] = { key: s.key, name: s.name, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] });
league.forEach(x => { team(x.h); team(x.a); });
league.filter(clPlayed).forEach(x => {
const H = team(x.h), A = team(x.a), g1 = x.ft[0], g2 = x.ft[1];
H.p++; A.p++; H.gf += g1; H.ga += g2; A.gf += g2; A.ga += g1;
const res = g1 > g2 ? ["W", "L"] : g1 < g2 ? ["L", "W"] : ["D", "D"];
[[H, res[0]], [A, res[1]]].forEach(([T, r]) => { T.form.push(r); if(r === "W"){ T.w++; T.pts += 3; } else if(r === "D"){ T.d++; T.pts++; } else T.l++; });
});
const list = Object.values(t).sort((p, q) => q.pts - p.pts || (q.gf - q.ga) - (p.gf - p.ga) || q.gf - p.gf || clTeam(p).name.localeCompare(clTeam(q).name));
list.forEach((T, i) => { const b = list[i - 1]; T.pos = b && b.pts === T.pts && b.gf - b.ga === T.gf - T.ga && b.gf === T.gf ? b.pos : i + 1; T.form = T.form.slice(-5); });
return list;
}
const clRk = x => x.md != null ? "md:" + x.md : "st:" + clStr(x.stg || "Other matches");
const clRkLabel = k => k == null ? "Matches" : /^md:/.test(k) ? "Matchday " + k.slice(3) : k.slice(3);
function clMcRounds(rows){
const by = {};
rows.forEach(x => { const k = clRk(x); (by[k] = by[k] || []).push(x.ko); });
const mid = k => { const a = by[k].slice().sort((p, q) => p - q); return a[Math.floor(a.length / 2)]; };
return Object.keys(by).sort((a, b) => mid(a) - mid(b) || a.localeCompare(b));
}
function clMcNowRound(rows){
const now = clNow(), next = rows.find(x => !clPlayed(x) && !/^(postponed|cancelled)$/.test(x.st) && x.ko > now - 4 * 3600e3);
if(next) return clRk(next);
const rs = clMcRounds(rows);
return rs.length ? rs[rs.length - 1] : null;
}
const clStageShort = s => clStr(s).replace(/Knockout Round Play-offs/i, "KO play-off").replace(/(\w+) Qualifying Round/i, "Qual. $1")
.replace(/^Round of (\d+)$/i, "Last $1").replace(/Quarter-finals?/i, "QF").replace(/Semi-finals?/i, "SF");
function clMcScore(x){
if(clPlayed(x)) return '<b>' + x.ft[0] + ' – ' + x.ft[1] + '</b><small>' + (x.st === "awarded" ? "Awarded" : "FT") + '</small>';
if(x.st === "live") return '<b class="live">Live</b><small>' + (x.min ? x.min + "'" : "") + '</small>';
if(x.st === "paused") return '<b class="live">Live</b><small>HT</small>';
if(x.st === "postponed") return '<b>Off</b><small>Postponed</small>';
if(x.st === "cancelled" || x.st === "suspended") return '<b>–</b><small>' + (x.st === "cancelled" ? "Cancelled" : "Suspended") + '</small>';
return '<b>' + clTime(x.ko) + '</b><small>' + CL_DAYS[new Date(x.ko).getDay()] + '</small>';
}
const clMcDate = ms => { const d = new Date(ms); return CL_DAYNAMES[d.getDay()] + " " + d.getDate() + " " + CL_MONTHS[d.getMonth()]; };
const clMcForm = f => '<span class="cl-form" aria-label="Form: ' + f.join(" ") + '">' + f.map(r => '<i class="' + r.toLowerCase() + '">' + r + '</i>').join("") + '</span>';
const clMcPos = T => T ? ordinal(T.pos) + " · " + clPts(T.pts) : "";
function clMcSide(comp, t){
const m = comp ? clMcNeed(comp) : null, T = m && m.table.find(x => x.key === (t && t.key));
return T && T.p ? '<small>' + clMcPos(T) + '</small>' + (T.form.length ? clMcForm(T.form) : "") : "";
}
const CL_TABLE_SVG = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M4 5h16M4 10h16M4 15h16M4 20h16M8 3v19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const CL_BADGE = { "fb.DED": "ere", "fb.PL": "premier", "fb.CL": "ucl", "fb.PD": "laliga", "fb.SA": "seriea", "fb.BL1": "bundesliga",
"fb.FL1": "ligue1", "fb.NL2": "eerste", "fb.BE1": "belgian",
"fb.ELC": "champ", "fb.PPL": "primeira", "fb.SPL": "scotland", "fb.TSL": "superlig", "fb.EL": "uel", "fb.ECL": "uecl",
"fb.SSL": "swiss", "fb.AUT": "austria", "fb.DEN": "denmark" };
const clBadge = (id, px) => typeof compBadge === "function" && CL_BADGE[id] ? compBadge(CL_BADGE[id], px) : "";
function clMcEntryHTML(){
return b4Sec("All competitions") + '<div class="cl-comps mch-all">' + CL_COMPS.map(C => {
const m = CL.mc[C.id], top = m && m.table[0] && m.table[0].p ? m.table[0] : null, b = clBadge(C.id, 40);
return '<button class="cl-comp" onclick="clGo(\'comp\',{comp:\'' + C.id + '\'})"><span class="cl-mcico' + (b ? " badge" : "") + '">' + (b || CL_TABLE_SVG) + '</span>' +
'<span class="m"><b>' + clE(C.name) + '</b><small>' + (top ? clE(clTeam(top).name) + " · " + clPts(top.pts) : mcPinned(C.id) ? "Pinned" : "Table and matches") + '</small></span></button>';
}).join("") + '</div>';
}
function clMcTab(t){ audio(); const v = clV(); v.tab = t; render(); }
function clMcMd(d){
audio();
const v = clV(), m = CL.mc[v.comp];
if(!m) return;
const rs = clMcRounds(m.rows), cur = v.rk != null ? v.rk : clMcNowRound(m.rows), i = rs.indexOf(cur);
v.rk = rs[Math.max(0, Math.min(rs.length - 1, i + d))];
render();
}
function clClubGo(comp, key){ clGo("club", { comp, team: key, from: clV() }); }
function clMatchGo(comp, fid){ clGo("match", { comp, fid, from: clV() }); }
let MC_LOAD = 0, MC_CSS = 0;
function mcNeed(){
if(MC_LOAD) return;
MC_LOAD = 1;
try{
if(!MC_CSS){
MC_CSS = 1;
["assets/pl/mc.css", "assets/pl/mc-charts.css"].forEach(href => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l); });
}
const add = (src, next, soft) => { const s = document.createElement("script"); s.src = src; s.onload = next; s.onerror = soft ? next : () => { MC_LOAD = 0; }; document.head.appendChild(s); };
add("assets/pl/mc-stats.js", () => add("assets/pl/mc-charts.js", () => add("assets/pl/mc.js", () => clRedraw()), true));
}catch(e){ MC_LOAD = 0; }
}
function clMatchPage(v){
if(typeof mcMatchPage === "function") return mcMatchPage(v);
mcNeed();
return b4Page({ title: "Match", ctx: "Loading…", back: "clBack()", cls: "clpage mcpage", body: '<div class="lgskel"></div>' });
}
const clCardTitle = c => { const m = /^(\w{3} \d{1,2} \w{3}) · (.+)$/.exec(clStr(c && c.label));
return clDartsCard(c) && m ? [m[1], m[2] + " · "] : [clStr(c && c.label), ""]; };
const clTitleCls = t => "clpage" + (clStr(t).length > 16 ? " cl-long" : "");
const CL_ZONE_LAB = { cl: "Champions League", clq: "Champions League qualifying", eu: "Europe", ecl: "Conference League", up: "Promotion",
l16: "Last 16", po: "Play-off", ko: "Knockout play-off", down: "Relegation", out: "Out" };
const CL_ZONE_ORDER = ["cl", "l16", "up", "clq", "eu", "ecl", "po", "ko", "down", "out"];
const CL_ZONES = {
"fb.DED": { n: 18, cl: [1], clq: [2], eu: [3, 4], po: [16], down: [17, 18] },
"fb.PL": { n: 20, cl: [1, 5], eu: [6], down: [18, 20] },
"fb.CL": { n: 36, cup: true, l16: [1, 8], ko: [9, 24], out: [25, 36] },
"fb.PD": { n: 20, cl: [1, 5], eu: [6], down: [18, 20] },
"fb.SA": { n: 20, cl: [1, 4], eu: [5, 6], down: [18, 20] },
"fb.BL1": { n: 18, cl: [1, 4], eu: [5, 6], po: [16], down: [17, 18] },
"fb.FL1": { n: 18, cl: [1, 4], eu: [5, 6], po: [16], down: [17, 18] },
"fb.NL2": { n: 20, up: [1, 2], po: [3, 8] },
"fb.BE1": { n: 18, po: [1, 6], down: [18], lab: { po: "Title play-offs" } },
"fb.ELC": { n: 24, up: [1, 2], po: [3, 6], down: [22, 24] },
"fb.PPL": { n: 18, cl: [1, 2], clq: [3], eu: [4, 5], po: [16], down: [17, 18] },
"fb.SPL": { n: 12, cl: [1], clq: [2], eu: [3, 4], po: [11], down: [12] },
"fb.TSL": { n: 18, cl: [1, 2], eu: [3, 4], down: [16, 18] },
"fb.EL": { n: 36, cup: true, l16: [1, 8], ko: [9, 24], out: [25, 36] },
"fb.ECL": { n: 36, cup: true, l16: [1, 8], ko: [9, 24], out: [25, 36] },
"fb.SSL": { n: 12, cl: [1], eu: [2, 3], po: [11], down: [12] },
"fb.AUT": { n: 12, cl: [1], eu: [2, 3], down: [12] },
"fb.DEN": { n: 12, cl: [1], eu: [2, 3], down: [11, 12] } };
const clCupStage = id => !!(CL_ZONES[id] && CL_ZONES[id].cup);
function clZoneOf(comp, pos, size){
const Z = CL_ZONES[comp];
if(!Z || !(pos > 0)) return null;
const sh = !Z.cup && size > 0 && Z.n ? size - Z.n : 0;
for(const k of CL_ZONE_ORDER){
const r = Z[k];
if(!r) continue;
const d = r[0] > Z.n / 2 ? sh : 0;
if(pos >= r[0] + d && pos <= (r.length > 1 ? r[1] : r[0]) + d) return { k, label: (Z.lab && Z.lab[k]) || CL_ZONE_LAB[k] };
}
return null;
}
const clCharts = () => { try{ return (typeof window !== "undefined" && window.mcCharts) || (typeof mcCharts !== "undefined" ? mcCharts : null) || null; }catch(e){ return null; } };
function clChart(fn, ...a){
const c = clCharts();
if(!c || typeof c[fn] !== "function") return "";
try{ return clStr(c[fn](...a)); }catch(e){ return ""; }
}
const clWide = () => { try{ return window.innerWidth >= 400; }catch(e){ return false; } };
function clFollowed(){ try{ const f = typeof mcFollow === "function" ? mcFollow() : null; return f && f.key ? clStr(f.key) : ""; }catch(e){ return ""; } }
const clFollowing = key => !!key && clFollowed() === clStr(key);
function clFollowKey(m){
const k = clFollowed();
return k && m && (m.table.some(t => t.key === k) || m.rows.some(x => x.h.key === k || x.a.key === k)) ? k : null;
}
const clGD = n => (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n);
const clDots = f => '<span class="cl-dots" role="img" aria-label="Form: ' + f.join(" ") + '">' + f.map(r => '<i class="' + r.toLowerCase() + '"></i>').join("") + '</span>';
const clSubTabs = (items, cur, fn, label) => '<div class="cl-sub" role="group" aria-label="' + clE(label) + '">' + items.map(t =>
'<button aria-pressed="' + (cur === t[0]) + '" onclick="' + fn + '(\'' + t[0] + '\')">' + t[1] + '</button>').join("") + '</div>';
const CL_PIN_SVG = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
'<path d="M8.5 3h7"/><path d="M10 3v6l-3.5 4h11L14 9V3"/><line x1="12" y1="13" x2="12" y2="21"/></svg>';
const clPinIco = () => typeof IPATHS !== "undefined" && IPATHS.pin ? ico("pin") : CL_PIN_SVG;
const clPinned = id => { try{ return typeof mcPinned === "function" && !!mcPinned(id); }catch(e){ return false; } };
function clPinHTML(id){
if(typeof mcPinToggle !== "function") return "";
const on = clPinned(id);
return '<button class="cl-pin' + (on ? " on" : "") + '" aria-pressed="' + on + '" onclick="clPinToggle(\'' + id + '\')">' + clPinIco() + '<span class="srsay">' + (on ? "Pinned" : "Pin") + '</span></button>';
}
function clPinToggle(id){ audio(); try{ mcPinToggle(id); }catch(e){} render(); }
function clFollowHTML(comp, key){
if(typeof mcFollowSet !== "function") return "";
const on = clFollowing(key);
return '<button class="cl-follow' + (on ? " on" : "") + '" aria-pressed="' + on + '" onclick="clFollowToggle(\'' + comp + '\',\'' + clE(key) + '\')">' +
ico(on ? "check" : "star") + '<span>' + (on ? "Following" : "Follow") + '</span></button>';
}
function clFollowToggle(comp, key){
audio();
if(clFollowing(key)){ try{ if(typeof mcFollowClear === "function") mcFollowClear(); }catch(e){} return render(); }
const m = CL.mc[comp], T = m && m.table.find(t => t.key === key), g = m && m.rows.find(x => x.h.key === key || x.a.key === key);
const name = clTeam(T || (g ? (g.h.key === key ? g.h : g.a) : { key })).name;
try{ mcFollowSet(comp, key, name); }catch(e){}
toast("Following " + name + ". Their matches come first.");
render();
}
const CL_COMP_TABS = [["table", "Table"], ["matches", "Matches"], ["leaders", "Leaders"], ["stats", "Stats"]];
function clCompPage(v){
const C = CL_COMPS.find(c => c.id === v.comp) || CL_COMPS[0], m = clMcNeed(C.id), tab = CL_COMP_TABS.some(t => t[0] === v.tab) ? v.tab : "table";
mcNeed();
const tabs = { label: C.name, cur: tab, fn: "clMcTab", items: CL_COMP_TABS, cls: "cl-tabs" };
const page = (body, season) => stdPage({ title: C.name, back: "clBack()", badge: clBadge(C.id, 36), acts: clPinHTML(C.id), tabs, body,
pill: season ? { label: season, say: "Season " + season } : null, cls: clTitleCls(C.name) + " cl-v3 cl-comppage brandglow" });
if(!m) return page(CL.mcErr ? '<div class="lgempty"><b>' + clE(CL.mcErr) + '</b><span>Check the connection and try again.</span></div>'
: '<span class="srsay" role="status">Loading…</span><div class="lgskel"></div>');
const rk = clMcCur(m, v), skel = '<div class="lgskel"></div>';
const body = tab === "matches" ? clMcMatchesHTML(C, m, rk)
: tab === "leaders" ? (typeof mcLeadersHTML === "function" ? mcLeadersHTML(C, m, v) : skel)
: tab === "stats" ? (typeof mcStatsTabHTML === "function" ? mcStatsTabHTML(C, m, v) : skel) : clMcTableHTML(C, m);
return page(body, clStr(m.season));
}
const CL_ZSTR = { cl: 1, l16: 1, up: 1, clq: 2, eu: 2, ecl: 2, po: 2, ko: 2, down: 1, out: 2 };
const CL_ZCOL = { cl: "top", l16: "top", up: "top", clq: "top2", eu: "eu", ecl: "ecl", po: "po", ko: "po", down: "down", out: "down" };
function clMcTableHTML(C, m){
const T = m.table;
if(!T.length) return '<div class="lgempty"><b>No matches yet</b><span>The table fills in as soon as the season\'s fixtures are in.</span></div>';
const fk = clFollowKey(m), cup = clCupStage(C.id), charts = clWide() && !!clCharts(), Z = {};
const rows = T.map((t, i) => {
const z = clZoneOf(C.id, i + 1, T.length), name = clTeam(t).name;
if(z && !Z[z.k]) Z[z.k] = { label: z.label, c: CL_ZCOL[z.k] || "top", s: CL_ZSTR[z.k] || 1 };
return { pos: t.pos, crest: clPatch({ key: t.key, name: t.name }, 36), name: clE(name), code: clTeamCode(t), me: t.key === fk, zone: z ? z.k : "", cls: t.key === fk ? "fol" : "",
go: "clClubGo('" + C.id + "','" + clE(t.key) + "')",
say: clE(name) + ', ' + ordinal(t.pos) + ', ' + clPts(t.pts) + ', ' + t.p + ' played' + (z ? ", " + clE(z.label) : "") + (t.key === fk ? ", the club you follow" : ""),
vals: { pts: t.pts, ppg: stdPPG(t.pts, t.p), p: t.p, w: t.w, d: t.d, l: t.l, gd: clGD(t.gf - t.ga), gf: t.gf, ga: t.ga, form: t.form.length ? clDots(t.form) : "", sp: charts ? clChart("sparkline", m, t.key) : "" } };
});
const cols = [{ k: "pts", h: "Pts", b: true, w: 50, a: "points" }, { k: "ppg", h: "PPG", w: 52, a: "points a game" }, { k: "p", h: "GP", w: 46, a: "played" },
{ k: "w", h: "W", w: 44, a: "won" }, { k: "d", h: "D", w: 44, a: "drawn" }, { k: "l", h: "L", w: 44, a: "lost" },
{ k: "gd", h: "GD", w: 52, a: "goal difference" }, { k: "gf", h: "GF", w: 46, a: "goals for" }, { k: "ga", h: "GA", w: 46, a: "goals against" }, { k: "form", h: "Form", w: 84 }]
.concat(charts ? [{ k: "sp", h: "Season", w: 104 }] : []);
const shown = CL_ZONE_ORDER.filter(k => Z[k]);
return stdHTML({ label: C.name + ", the table", key: "mc:" + C.id, cls: "cl-std-mc", head: "Club", pin: "crest", nameW: 132, cols, rows, zones: Z }) +
stdKeyHTML({ zones: Z, show: shown, head: cup ? "The league stage" : "Where the places lead" }) +
stdNotesHTML('<p>' + (cup ? "The top eight go straight to the last 16; 9th to 24th play off for the other eight places." : "Zones are a guide: cup winners and coefficients can change who goes where.") +
'</p><p>3 points for a win, 1 for a draw; level on points, goal difference, then goals scored. Tap a club for its page.</p>');
}
const clMcKeep = (x, mf) => mf === "res" ? clPlayed(x) : mf === "fix" ? !clPlayed(x) && x.st !== "cancelled" : true;
function clMcRoundsFor(rows, mf){
const rs = clMcRounds(rows);
return mf === "res" || mf === "fix" ? rs.filter(k => rows.some(x => clRk(x) === k && clMcKeep(x, mf))) : rs;
}
function clMcCur(m, v){
const mf = v.mf || "all";
if(mf === "all") return v.rk != null ? v.rk : clMcNowRound(m.rows);
const rs = clMcRoundsFor(m.rows, mf);
if(v.rk != null && rs.includes(v.rk)) return v.rk;
if(mf === "res") return rs.length ? rs[rs.length - 1] : null;
const now = clMcNowRound(m.rows), soon = clNow() - 4 * 3600e3;
return rs.includes(now) ? now : rs.find(k => m.rows.some(x => clRk(x) === k && clMcKeep(x, "fix") && x.ko > soon)) || (rs.length ? rs[rs.length - 1] : null);
}
function clMcMf(f){ audio(); const v = clV(); v.mf = /^(res|fix)$/.test(f) ? f : "all"; v.rk = null; render(); }
function clMcGo(d){
const v = clV(), m = CL.mc[v.comp];
if(!m) return;
if(!v.mf || v.mf === "all") return clMcMd(d);
audio();
const rs = clMcRoundsFor(m.rows, v.mf), i = rs.indexOf(clMcCur(m, v));
if(i < 0) return;
v.rk = rs[Math.max(0, Math.min(rs.length - 1, i + d))];
render();
}
function clMcMatchesHTML(C, m, rk){
const mf = clV().mf || "all", fk = clFollowKey(m), rs = clMcRoundsFor(m.rows, mf), i = rs.indexOf(rk);
const games = rk == null ? [] : m.rows.filter(x => clRk(x) === rk && clMcKeep(x, mf));
const nav = '<div class="cl-mdnav"><button onclick="clMcGo(-1)" aria-label="Round before"' + (i <= 0 ? " disabled" : "") + '>‹</button><b>' + clE(clRkLabel(rk)) + '</b>' +
'<button onclick="clMcGo(1)" aria-label="Round after"' + (i < 0 || i >= rs.length - 1 ? " disabled" : "") + '>›</button></div>';
const none = mf === "res" ? ["No results yet", "The scores come in at full time."] : mf === "fix" ? ["No matches left to play", "The season's fixtures are all played."]
: ["No matches here yet", "The fixtures come in as soon as they are set."];
let day = "";
return clSubTabs([["all", "All"], ["res", "Results"], ["fix", "Fixtures"]], mf, "clMcMf", "Which matches") + nav + games.map(x => {
const d = clMcDate(x.ko), head = d !== day ? (day = d, b4Sec(d)) : "";
return head + clMcMatchHTML(C, x, fk);
}).join("") + (games.length ? "" : '<div class="lgempty"><b>' + none[0] + '</b><span>' + none[1] + '</span></div>');
}
function clMcMatchHTML(C, x, fk){
const cc = clPair(clTeam(x.h), clTeam(x.a));
return '<div class="cl-mm' + (clPlayed(x) ? " done" : "") + (fk && (x.h.key === fk || x.a.key === fk) ? " fol" : "") + '" style="--hc:' + cc[0].data + ';--ac:' + cc[1].data + '"><button class="h" onclick="clClubGo(\'' + C.id + '\',\'' + clE(x.h.key) + '\')"><span>' + clE(clTeam(x.h).name) + '</span>' + clPatch(x.h, 22) + '</button>' +
'<button class="sc mcgo" onclick="clMatchGo(\'' + C.id + '\',\'' + clE(x.id) + '\')" aria-label="The match: ' + clE(clTeam(x.h).name) + ' v ' + clE(clTeam(x.a).name) + '">' + clMcScore(x) + '</button>' +
'<button class="a" onclick="clClubGo(\'' + C.id + '\',\'' + clE(x.a.key) + '\')">' + clPatch(x.a, 22) + '<span>' + clE(clTeam(x.a).name) + '</span></button></div>';
}
function clClubAll(k){ audio(); const v = clV(); if(v) v[k] = true; render(); }
function clClubPage(v){
const C = CL_COMPS.find(c => c.id === v.comp) || CL_COMPS[0], m = clMcNeed(C.id);
mcNeed();
if(!m) return b4Page({ title: "Club", ctx: CL.mcErr || "Loading…", back: "clBack()", cls: "clpage cl-v3", body: CL.mcErr ? "" : '<div class="lgskel"></div>' });
const T = m.table.find(t => t.key === v.team), games = m.rows.filter(x => x.h.key === v.team || x.a.key === v.team);
const name = clTeam(T || (games[0] ? (games[0].h.key === v.team ? games[0].h : games[0].a) : { key: v.team })).name;
const played = games.filter(clPlayed).reverse(), next = games.filter(x => !clPlayed(x) && x.st !== "cancelled");
const res = x => { const home = x.h.key === v.team, f = home ? x.ft[0] : x.ft[1], a = home ? x.ft[1] : x.ft[0]; return f > a ? "w" : f < a ? "l" : "d"; };
const row = (x, done) => {
const home = x.h.key === v.team, opp = home ? x.a : x.h, d = new Date(x.ko);
return '<button class="cl-crow" onclick="clMatchGo(\'' + C.id + '\',\'' + clE(x.id) + '\')"><span class="t">' + (x.md != null ? "MD " + x.md : clE(clStageShort(x.stg))) + '<br>' + CL_DAYS[d.getDay()] + " " + d.getDate() + " " + CL_MONTHS[d.getMonth()] + '</span>' +
'<span class="o clublink" onclick="event.stopPropagation();clClubGo(\'' + C.id + '\',\'' + clE(opp.key) + '\')">' + clPatch(opp, 22) + '<span>' + (home ? "v " : "at ") + clE(clTeam(opp).name) + '</span></span>' +
(done ? '<span class="r ' + res(x) + '">' + (home ? x.ft[0] + "–" + x.ft[1] : x.ft[1] + "–" + x.ft[0]) + '</span>' : '<span class="r up">' + clMcScore(x) + '</span>') + '</button>';
};
const strip = T && T.p ? '<div class="cl-strip">' + [["Position", ordinal(T.pos)], ["Points", T.pts], ["Goal diff.", clGD(T.gf - T.ga)]].map(c =>
'<span><small>' + c[0] + '</small><b>' + c[1] + '</b></span>').join("") + '<span><small>Form</small>' + (T.form.length ? clDots(T.form) : "<b>–</b>") + '</span></div>' : "";
const cc = typeof clubColours === "function" ? clubColours(clTeam({ key: v.team, name })) : null;
const head = '<div class="b4card dark cl-clubhead"' + (cc ? ' style="--hc:' + cc.data + ';--hg:' + cc.glow + '"' : "") + '><div class="cl-chtop">' + clPatch({ key: v.team, name }, 60) + '<div class="cl-chname"><span class="cl-kick">' + clE(C.name) + '</span><h2>' + clE(name) + '</h2>' +
(T && T.p ? '<p class="cl-when">' + T.p + ' played · ' + T.w + ' won, ' + T.d + ' drawn, ' + T.l + ' lost</p>' : "") + '</div>' + clFollowHTML(C.id, v.team) + '</div>' + strip + '</div>';
const more = typeof mcClubMoreHTML === "function" ? mcClubMoreHTML(C, m, v.team, name, next) : '<div class="lgskel cl-skel-s"></div>';
const story = next.length && typeof mcClubStoryHTML === "function" ? mcClubStoryHTML(C, m, next[0]) : "";
const mini = '<div class="cl-mini" aria-hidden="true"><button class="mc-miniback" onclick="clBack()" tabindex="-1" aria-label="Back">‹</button>' + clPatch({ key: v.team, name }, 28) +
'<b>' + clE(name) + '</b>' + (T && T.p ? '<span class="mc-mpill">' + ordinal(T.pos) + '</span>' : "") + '</div>';
return b4Page({ title: name, ctx: C.name + (T ? " · " + ordinal(T.pos) : ""), back: "clBack()", cls: clTitleCls(name) + " cl-v3 clclub", glow: cc ? [cc.glow, cc.glow] : null,
body: head + mini + more + (next.length ? b4Sec("Next") + row(next[0], false) + story + next.slice(1, 5).map(x => row(x, false)).join("") : "") +
(played.length ? b4Sec("Results") + (v.allRes ? played : played.slice(0, 5)).map(x => row(x, true)).join("") +
(!v.allRes && played.length > 5 ? '<button class="cl-more" onclick="clClubAll(\'allRes\')">All ' + played.length + ' results ›</button>' : "") : "") +
(next.length > 5 ? b4Sec("Later") + (v.allFix ? next.slice(5) : next.slice(5, 10)).map(x => row(x, false)).join("") +
(!v.allFix && next.length > 10 ? '<button class="cl-more" onclick="clClubAll(\'allFix\')">All ' + (next.length - 5) + ' fixtures ›</button>' : "") : "") +
'<p class="cl-sum">Tap a match for its preview or result, or a club for its page.</p>' });
}
let clTickI = null;
function clTickOn(){
if(clTickI) return;
try{
clTickI = setInterval(() => {
if(!clOn()){ clearInterval(clTickI); clTickI = null; return; }
try{ document.querySelectorAll("[data-cl-until]").forEach(el => { el.textContent = clLeft(+el.getAttribute("data-cl-until"))[0]; }); }catch(e){}
}, 20000);
}catch(e){}
}
const CL_C = { paper: "#efe4c8", cream: "#F8F1DD", grass: "#123D24", deep: "#0a1f13", card: "#14422A", edge: "#0b2416",
dim: "#4f6b56", sage: "#8FB79E", red: "#b8261c", up: "#2f8f52", white: "#ffffff" };
const CL_W = 1080, CL_H = 1350;
function clSite(){ let u = null; try{ u = acctRedirect(); }catch(e){} u = clStr(u) || "https://ballquiz.app/"; return u.replace(/index\.html$/, ""); }
const clSiteShort = () => clSite().replace(/^https?:\/\//, "").replace(/\/$/, "");
const clJoinURL = (code, name) => clSite() + "?join=" + clStr(code) + (clStr(name).trim() ? "&l=" + encodeURIComponent(clStr(name).trim().slice(0, 30)).replace(/%20/g, "+") : "");
function clShareLeague(id){
const L = CL.leagues || [];
const l = (id && L.find(x => x.id === id)) || null;
if(l) return { id: l.id, name: l.name, code: l.code, series: l.series };
const t = id && CL.table[id];
if(t && t.league) return { id, name: t.league.name, code: t.league.code, series: t.league.series };
if(L[0]) return { id: L[0].id, name: L[0].name, code: L[0].code, series: L[0].series };
try{ const s = JSON.parse(localStorage.getItem("ball4-pl-strip") || "null"); if(s && s.lg && s.lg.code) return { name: s.lg.name, code: s.lg.code }; }catch(e){}
return null;
}
function clJoinLine(id){
const l = clShareLeague(id);
return l ? "Join my league " + clStr(l.name) + ": " + clJoinURL(l.code, l.name) : "Play along: " + clSite();
}
function clCanvas(){
try{ const c = document.createElement("canvas"); c.width = CL_W; c.height = CL_H; const x = c.getContext("2d"); return x ? { c, x } : null; }catch(e){ return null; }
}
async function clFontsReady(){
try{
if(typeof shareReady === "function") return await shareReady();
if(typeof document === "undefined" || !document.fonts) return;
await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
}catch(e){}
}
const clBlob = c => new Promise(r => { try{ c.toBlob(b => r(b || null), "image/png"); }catch(e){ r(null); } });
function clFitText(x, text, maxW, w, px, wide, min){ return shareFit(x, text, maxW, w, px, wide, min); }
function clPatchSrc(t, px){
try{
const T = clTeam(t), ident = T.own || (T.slug ? null : { name: T.name, code: T.code, c1: "#5a6470", c2: "#ffffff", p: "plain" });
return ident ? crestURL(T.slug || "pl|" + T.key, "patch", px, ident) : null;
}catch(e){ return null; }
}
function clColourBlock(x, t, cx, cy, h, P){
const im = typeof shareImg === "function" ? shareImg(clPatchSrc(t, 168)) : null;
if(im){ const w = h * im.naturalWidth / im.naturalHeight; x.drawImage(im, cx - w / 2, cy - h / 2, w, h); return; }
const T = clTeam(t), o = T.own || null, c1 = clStr(o && o.c1) || P.raised, c2 = clStr(o && o.c2) || P.dim, w = Math.round(h * .8), l = cx - w / 2, top = cy - h / 2;
x.save(); shareRound(x, l, top, w, h, 8); x.clip();
x.fillStyle = c1; x.fillRect(l, top, w, h);
x.fillStyle = c2; x.fillRect(l + w * .62, top, w * .38, h);
x.restore();
x.strokeStyle = "rgba(255,255,255,.2)"; x.lineWidth = 2; shareRound(x, l, top, w, h, 8); x.stroke();
}
function clJoinSlab(x, top, league, P){
const l = clShareLeague(league && league.id), h = 150, pad = 56;
x.fillStyle = P.ink; shareRound(x, pad, top, CL_W - pad * 2, h, 44); x.fill();
x.fillStyle = P.accInk; x.textAlign = "center";
const say = l ? "Join my league · " + l.name : "Play along", url = l ? clSiteShort() + "?join=" + l.code : clSiteShort();
clFitText(x, say, CL_W - pad * 2 - 80, 600, 30, false, 20); x.fillText(say, CL_W / 2, top + 54);
clFitText(x, url, CL_W - pad * 2 - 80, 800, 50, true, 28); x.fillText(url, CL_W / 2, top + 112);
return top + h;
}
function clCardCanvas(cardId, leagueId){
const k = CL.card[cardId], cv = clCanvas();
if(!k || !cv) return null;
const { c, x } = cv, F = clF(cardId), lg = clShareLeague(leagueId), P = sharePal();
shareFrame(x, CL_W, CL_H, P);
shareHead(x, CL_W, P, "Call It");
shareTitle(x, CL_W, P, 262, clStr(k.card.label), clSeriesName(k.card.series, k.card.series_name));
const rows = F.slice(0, 18), extra = F.length - rows.length + Math.max(0, (k.card && k.card.more) | 0);
const top0 = 380, footTop = CL_H - 60 - 150 - 30, avail = footTop - top0 - 110 - (extra ? 40 : 0);
const rh = Math.min(84, Math.floor(avail / Math.max(1, rows.length))), fsMax = Math.max(22, Math.min(36, Math.round(rh * .42)));
const bh = Math.round(rh * .66), hx = 452, ax = CL_W - 452, nameW = hx - bh * .5 - 18 - 210;
const names = rows.flatMap(f => [clTeam(f.home).name, clTeam(f.away).name]);
const fs = names.reduce((m, nm) => Math.min(m, clFitText(x, nm, nameW, 700, fsMax, false, 18)), fsMax);
shareCard(x, P, 56, top0 - 16, CL_W - 112, rows.length * rh + 32);
x.textBaseline = "middle";
rows.forEach((f, i) => {
const y = top0 + i * rh + rh / 2, H = clTeam(f.home), A = clTeam(f.away);
if(i){ x.fillStyle = P.line; x.fillRect(88, y - rh / 2 - 1, CL_W - 176, 2); }
if(f.top){ x.fillStyle = shareRGBA(P.ink, .06); x.fillRect(56, y - rh / 2 + 1, CL_W - 112, rh - 2); }
const tf = Math.round(fsMax * .7), tl = f.top ? Math.max(14, Math.round(tf * .72)) : 0;
x.textAlign = "left"; x.fillStyle = P.dim; shareFont(x, 500, tf, false);
const done = !!f.ft && (f.status === "finished" || f.status === "awarded");
x.fillText(done ? "FT" : clDay(f.ko), 92, f.top ? y - tl * .62 : y);
if(f.top){ x.fillStyle = P.ink; shareFont(x, 600, tl, false); x.fillText("Top match", 92, y + tf * .62); }
clColourBlock(x, f.home, hx - bh * .4, y, bh, P);
clColourBlock(x, f.away, ax + bh * .4, y, bh, P);
x.fillStyle = P.ink; shareFont(x, 700, fs, false);
x.textAlign = "right"; x.fillText(H.name, hx - bh * .9 - 14, y);
x.textAlign = "left"; x.fillText(A.name, ax + bh * .9 + 14, y);
x.textAlign = "center";
if(done){
const mid = f.ft[0] + " – " + f.ft[1]; shareFont(x, 800, Math.round(fs * 1.05), true);
const bw = x.measureText(mid).width + 28; x.fillStyle = P.raised; shareRound(x, CL_W / 2 - bw / 2, y - fs * .8, bw, fs * 1.6, 12); x.fill();
x.fillStyle = P.ink; x.fillText(mid, CL_W / 2, y + 1);
} else { x.fillStyle = P.dim; shareFont(x, 600, Math.round(fs * .9), false); x.fillText("v", CL_W / 2, y); }
});
if(extra){ x.fillStyle = P.dim; x.textAlign = "center"; shareFont(x, 600, 26, false); x.fillText("and " + extra + " more", CL_W / 2, top0 + rows.length * rh + 52); }
x.textBaseline = "alphabetic";
x.fillStyle = P.dim; x.textAlign = "center"; shareFont(x, 400, 32, false);
x.fillText("Call the scores. Beat your mates. All season.", CL_W / 2, Math.min(footTop - 20, top0 + rows.length * rh + (extra ? 108 : 78)));
clJoinSlab(x, footTop + 10, lg, P);
return c;
}
function clSeqLabel(series, seq){
if(seq == null) return "";
const c = (CL.cards || []).find(k => k.series === series && k.seq === seq);
if(c) return clStr(c.label);
const k = Object.values(CL.card || {}).find(d => d && d.card && d.card.series === series && d.card.seq === seq);
if(k) return clStr(k.card.label);
return series === "week" ? "round " + seq : /^c-/.test(clStr(series)) ? "Week " + (seq % 100) : "Matchday " + seq;
}
function clTri(x, cx, cy, s, up, col){
x.fillStyle = col; x.beginPath();
if(up){ x.moveTo(cx, cy - s); x.lineTo(cx + s, cy + s * .8); x.lineTo(cx - s, cy + s * .8); }
else { x.moveTo(cx, cy + s); x.lineTo(cx + s, cy - s * .8); x.lineTo(cx - s, cy - s * .8); }
x.closePath(); x.fill();
}
function clTableCanvas(leagueId){
const t = CL.table[leagueId], cv = clCanvas();
if(!t || !cv) return null;
const { c, x } = cv, L = t.league, rows = (t.rows || []).slice(), lg = clShareLeague(leagueId), P = sharePal();
const mine = (CL.leagues || []).find(l => l.id === leagueId), ser = CL_SERIES.find(s => s.id === L.series);
const seriesName = clStr((mine && mine.series_name) || (ser && ser.name) || L.series);
const after = clSeqLabel(L.series, t.last_seq);
shareFrame(x, CL_W, CL_H, P);
shareHead(x, CL_W, P, "Call It");
shareTitle(x, CL_W, P, 262, clStr(L.name), seriesName + (after ? " · after " + after : ""));
const me = rows.find(r => r.me), top = rows.slice(0, 10), extra = me && !top.includes(me) ? [me] : [];
const top0 = 420, footTop = CL_H - 60 - 150 - 30, n = top.length + extra.length + (extra.length ? .5 : 0);
const rh = Math.min(74, Math.floor((footTop - top0 - 70) / Math.max(1, n)));
x.textBaseline = "middle";
const draw = (r, i, y) => {
if(r.me){ x.fillStyle = shareRGBA(P.ink, .08); x.fillRect(56, y - rh / 2, CL_W - 112, rh); x.fillStyle = P.ink; x.fillRect(56, y - rh / 2, 6, rh); }
else if(i){ x.fillStyle = P.line; x.fillRect(56, y - rh / 2 - 1, CL_W - 112, 2); }
x.fillStyle = P.dim; x.textAlign = "right"; shareFont(x, 400, Math.round(rh * .44), false); x.fillText(String(r.pos), 128, y);
if(r.prev != null && r.prev !== r.pos) clTri(x, 164, y, 11, r.prev > r.pos, r.prev > r.pos ? P.pos : P.dim);
else { x.fillStyle = P.dim; x.textAlign = "center"; shareFont(x, 600, 22, false); x.fillText(r.prev == null ? "·" : "=", 164, y); }
const nm = clStr(r.display_name) + (r.me ? "  (you)" : "");
x.fillStyle = P.ink; x.textAlign = "left"; clFitText(x, nm, CL_W - 200 - 330, 700, Math.round(rh * .46), false, 22);
x.fillText(nm, 200, y);
x.textAlign = "right"; x.fillStyle = P.dim; shareFont(x, 400, Math.round(rh * .36), false); x.fillText(r.last == null ? "" : "+" + r.last, CL_W - 190, y);
x.fillStyle = P.ink; shareFont(x, 800, Math.round(rh * .5), true); x.fillText(String(r.pts), CL_W - 72, y);
};
x.fillStyle = P.dim; x.textAlign = "right"; shareFont(x, 400, 26, false);
x.fillText("Last", CL_W - 190, top0 - 20); x.fillText("Pts", CL_W - 72, top0 - 20);
top.forEach((r, i) => draw(r, i, top0 + 10 + i * rh + rh / 2));
if(extra.length){
const gy = top0 + 10 + top.length * rh + rh * .25;
x.fillStyle = P.dim; [-24, 0, 24].forEach(d => { x.beginPath(); x.arc(CL_W / 2 + d, gy, 3.5, 0, Math.PI * 2); x.fill(); });
draw(me, top.length, top0 + 10 + (top.length + .5) * rh + rh / 2);
}
x.textBaseline = "alphabetic";
const line = rows.length < 2 ? "Just one so far. The table fills up as your mates join." :
me && me.pos === 1 ? "Top of the table. Someone come and take it." : me && me.prev != null && me.prev > me.pos ? "Up " + (me.prev - me.pos) + " this round." : rows.length + " players. Every match moves it.";
x.fillStyle = P.dim; x.textAlign = "center"; shareFont(x, 400, 32, false);
x.fillText(line, CL_W / 2, Math.min(footTop - 24, top0 + 10 + (top.length + (extra.length ? 1.5 : 0)) * rh + 60));
clJoinSlab(x, footTop + 10, lg, P);
return c;
}
async function clCardImage(cardId, leagueId){ await clFontsReady(); const c = await shareDraw(() => clCardCanvas(cardId, leagueId)); return c ? clBlob(c) : null; }
async function clTableImage(leagueId){ await clFontsReady(); const c = await shareDraw(() => clTableCanvas(leagueId)); return c ? clBlob(c) : null; }
function clCardText(cardId, leagueId){
const k = CL.card[cardId], F = k ? clF(cardId) : [], first = F.filter(clOpen).map(f => f.ko).sort((a, b) => a - b)[0];
return clStr(k && k.card.label) + " · " + (k ? clSeriesName(k.card.series, k.card.series_name) : "") + ": call the scores on BALL." + (first ? " First kick-off " + clDay(first) + "." : "") + "\n" + clJoinLine(leagueId);
}
function clTableText(leagueId){
const t = CL.table[leagueId], rows = t ? (t.rows || []) : [], me = rows.find(r => r.me), after = t ? clSeqLabel(t.league.series, t.last_seq) : "";
const top = rows.slice(0, 3).map(r => r.pos + ". " + clStr(r.display_name) + " " + r.pts).join(", ");
return clStr(t && t.league.name) + (after ? " after " + after : "") + (top ? ": " + top : "") + (me && me.pos > 3 ? ". Me: " + ordinal(me.pos) + " on " + me.pts : "") + ".\n" + clJoinLine(leagueId);
}
function clRevealText(league, card, fid){
const k = CL.card[card], b = CL.board[league + ":" + card], fx = k && (k.fixtures || []).find(x => +x.id === +fid), bf = b && (b.fixtures || []).find(x => +x.id === +fid);
const lgName = clStr(((CL.leagues || []).find(l => l.id === league) || {}).name), ft = bf && bf.ft;
if(!fx) return "The calls are in on BALL.\n" + clJoinLine(league);
const H = clTeam(fx.home).name, A = clTeam(fx.away).name, ms = (b && b.members) || [], has = ms.filter(m => m.calls && m.calls[fid]);
const res = c => c[0] > c[1] ? "h" : c[0] < c[1] ? "a" : "d";
const right = ft ? has.filter(m => res(m.calls[fid]) === res(ft)).length : 0, exact = ft ? has.filter(m => m.calls[fid][0] === ft[0] && m.calls[fid][1] === ft[1]).length : 0;
const mine = ms.find(m => m.me), my = mine && mine.calls && mine.calls[fid];
return "The calls are in · " + H + " v " + A + (ft ? " " + ft[0] + "–" + ft[1] : "") + (lgName ? " · " + lgName : "") + "." +
(ft && has.length ? " " + right + " of " + has.length + " called the result" + (exact ? ", " + exact + " the exact score" : "") + "." : "") +
(my ? " Mine: " + my[0] + "–" + my[1] + "." : "") + "\n" + clJoinLine(league);
}
function clSharePNG(blob, name, text){
try{
if(blob && typeof File === "function" && navigator.canShare){
const file = new File([blob], name, { type: "image/png" });
if(navigator.canShare({ files: [file] })) return navigator.share({ files: [file], text }).catch(() => {});
}
}catch(e){}
if(blob) clDownload(blob, name);
return clShareText(text, blob ? "Picture saved and the words copied. Paste them in your group." : null);
}
function clDownload(blob, name){
try{
const u = URL.createObjectURL(blob), a = document.createElement("a");
a.href = u; a.download = name; document.body.appendChild(a); a.click();
setTimeout(() => { try{ a.remove(); URL.revokeObjectURL(u); }catch(e){} }, 2000);
}catch(e){}
}
const clTlm = what => { try{ if(typeof tlmEvent === "function") tlmEvent("share", { what }); }catch(e){} };
const clFile = s => clStr(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "ball";
async function clCardShare(cardId, leagueId){
audio(); clTlm("pl-card");
const k = CL.card[cardId];
if(!k){ toast("The round is still loading. Try again in a moment.", true); return; }
const text = clCardText(cardId, leagueId), blob = await clCardImage(cardId, leagueId);
return clSharePNG(blob, "ball-call-it-" + clFile(k.card.label) + ".png", text);
}
async function clTableShare(leagueId){
audio(); clTlm("pl-table");
const t = CL.table[leagueId];
if(!t){ clLoadTable(leagueId); toast("The table is still loading. Try again in a moment.", true); return; }
const text = clTableText(leagueId), blob = await clTableImage(leagueId);
return clSharePNG(blob, "ball-" + clFile(t.league.name) + "-table.png", text);
}
function clRevealShare(league, card, fid){ audio(); clTlm("pl-reveal"); return clShareText(clRevealText(league, card, fid)); }
function clCopyLink(leagueId){
audio();
const l = clShareLeague(leagueId);
if(!l) return;
const u = clJoinURL(l.code, l.name);
try{ navigator.clipboard.writeText(u).then(() => toast("Invite link copied: " + u), () => toast(u)); }catch(e){ toast(u); }
}
function clOwner(leagueId){
const t = CL.table[leagueId], l = (CL.leagues || []).find(x => x.id === leagueId);
let me = null; try{ me = acct().id; }catch(e){}
return !!((t && t.league && me && t.league.owner === me) || (l && l.role === "owner"));
}
function clLeagueCard(leagueId){
const l = (CL.leagues || []).find(x => x.id === leagueId), t = CL.table[leagueId], series = (l && l.series) || (t && t.league.series);
const cs = (CL.cards || []).filter(c => c.series === series).sort((a, b) => (a.next_lock || Infinity) - (b.next_lock || Infinity));
return cs[0] || null;
}
function clCardDone(cardId){
const F = clF(cardId);
return F.length > 0 && !F.some(clOpen) && F.some(f => f.status === "finished" || f.status === "awarded");
}
const MC_PINS = "ball4-mc-pins", MC_CLUB = "ball4-mc-club", MC_STRIP = "ball4-mc-strip";
const MC_FOLLOW_FROM_FAV = true;
const MCH_GROUPS = [["Netherlands", "Netherlands"], ["Big five", "Europe's big five"], ["Europe", "Europe"], ["More", "More"]];
const MCH_LANG_CC = { nl: "nl", de: "de", fr: "fr", es: "es", it: "it", pt: "pt", da: "dk", tr: "tr" };
const MCH_LOCAL = { nl: "fb.DED", be: "fb.BE1", gb: "fb.PL", es: "fb.PD", it: "fb.SA", de: "fb.BL1", fr: "fb.FL1", pt: "fb.PPL",
tr: "fb.TSL", ch: "fb.SSL", at: "fb.AUT", dk: "fb.DEN" };
const mchComp = id => CL_COMPS.find(c => c.id === id) || null;
const mchGet = k => { try{ return localStorage.getItem(k); }catch(e){ return null; } };
const mchPut = (k, v) => { try{ localStorage.setItem(k, v); }catch(e){} };
const mchFeel = () => { try{ if(typeof haptic === "function") haptic("select"); }catch(e){} };
function mchV(){
if(typeof LEAGUE_VIEW === "undefined" || !LEAGUE_VIEW) return null;
return LEAGUE_VIEW.hub || (LEAGUE_VIEW.hub = { f: null, d: 0, read: {} });
}
function mchRedraw(){
try{
const o = typeof $ === "function" ? $("#overlay") : null;
if(o && o.classList && o.classList.contains("show") && /mch-editsheet/.test(o.innerHTML || "")){
const sh = o.querySelector ? o.querySelector(".sheet") : null;
if(sh) sh.innerHTML = mchEditHTML(); else sheet(mchEditHTML());
}
}catch(e){}
clRedraw();
}
function mchPinsDefault(){
let langs = [];
try{ langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""]).map(String); }catch(e){}
let local = null;
for(const l of langs){
const [lang, reg] = l.toLowerCase().split("-");
local = MCH_LOCAL[reg] || MCH_LOCAL[MCH_LANG_CC[lang]] || null;
if(local) break;
}
return [local, "fb.PL", "fb.CL"].filter((x, i, a) => x && a.indexOf(x) === i);
}
function mcPins(){
const raw = mchGet(MC_PINS);
if(raw != null){
try{ const a = JSON.parse(raw); if(Array.isArray(a)) return a.filter((id, i) => !!mchComp(id) && a.indexOf(id) === i); }catch(e){}
}
return mchPinsDefault();
}
function mcPinned(id){ return mcPins().includes(id); }
function mcPinToggle(id){
if(!mchComp(id)) return false;
mchFeel();
const a = mcPins(), i = a.indexOf(id);
if(i >= 0) a.splice(i, 1); else a.push(id);
mchPut(MC_PINS, JSON.stringify(a));
const H = mchV();
if(H && H.f === id && i >= 0) H.f = null;
mchRedraw();
return i < 0;
}
function mchPinUp(id){
const a = mcPins(), i = a.indexOf(id);
if(i <= 0) return;
mchFeel();
a.splice(i - 1, 0, a.splice(i, 1)[0]);
mchPut(MC_PINS, JSON.stringify(a));
mchRedraw();
}
function mcFollow(){
const raw = mchGet(MC_CLUB);
if(raw != null){
try{ const o = JSON.parse(raw); return o && o.comp && o.key ? { comp: clStr(o.comp), key: clStr(o.key), name: clStr(o.name) } : null; }catch(e){ return null; }
}
return MC_FOLLOW_FROM_FAV ? mchFollowFav() : null;
}
function mcFollowSet(comp, key, name){
if(!comp || !key) return;
mchFeel();
mchPut(MC_CLUB, JSON.stringify({ comp: clStr(comp), key: clStr(key), name: clStr(name || clTeam({ key, name }).name) }));
mchStripSave(true); mchRedraw();
}
function mcFollowClear(){ mchPut(MC_CLUB, "null"); mchStripSave(true); mchRedraw(); }
const mchNorm = s => clStr(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
.replace(/\b(fc|afc|cf|sc|ac|as|sv|bv|ssc|rc|cd|fk|sk)\b/g, " ").replace(/[^a-z0-9]+/g, "");
const MCH_RESERVE = /^jong |\b(ii|b|u2[13]|reserves)$/i;
function mchFollowFav(){
let slug = null;
try{ const f = acctLocal().fav; slug = f && f.club; }catch(e){}
if(!slug){ try{ const m = mine(); slug = m && m.fav && m.fav.club; }catch(e){} }
if(!slug) return null;
let own = null; try{ own = clubOf(slug); }catch(e){}
const want = mchNorm(own && own.name ? own.name : clStr(slug).replace(/-/g, " ")), hits = {};
CL_COMPS.filter(C => !C.cup).forEach(C => {
const m = CL.mc[C.id];
((m && m.table) || []).forEach(t => {
const T = clTeam(t), byName = !!want && (mchNorm(T.name) === want || mchNorm(t.name) === want);
const bySlug = T.slug === slug && !MCH_RESERVE.test(T.name) && !MCH_RESERVE.test(clStr(t.name));
if(byName || bySlug) (hits[t.key] = hits[t.key] || []).push({ comp: C.id, key: clStr(t.key), name: T.name });
});
});
const keys = Object.keys(hits);
return keys.length === 1 && hits[keys[0]].length === 1 ? Object.assign({ fav: true }, hits[keys[0]][0]) : null;
}
function mchNeed(id){
const H = mchV(), m = CL.mc[id], busy = CL.mcBusy || (CL.mcBusy = {}), err = CL.mcHubErr || (CL.mcHubErr = {});
if(m && Date.now() - m.at < 5 * 60e3) return m;
if(!H || H.read[id] || busy[id]) return m || null;
if(!sbClient()){
CL.mcSbN = (CL.mcSbN || 0) + 1;
if(CL.mcSbN > 12){ err[id] = 1; return m || null; }
if(!CL.mcSbT) CL.mcSbT = setTimeout(() => { CL.mcSbT = 0; clRedraw(); }, 900);
return m || null;
}
H.read[id] = 1; busy[id] = 1; err[id] = 0; CL.asked["mc:" + id] = Date.now();
clMcLoad(id).then(() => { busy[id] = 0; mchLanded(); }, () => { busy[id] = 0; err[id] = 1; mchLanded(); });
return m || null;
}
function mchLanded(){ mchStripSave(true); clRedraw(); }
function mchRetry(){ audio(); const H = mchV(); if(H) H.read = {}; CL.mcHubErr = {}; CL.mcSbN = 0; render(); }
function mchStripSave(force){
try{
if(!force && Date.now() - (CL.mcStripAt || 0) < 60000) return;
const F = mcFollow(), ids = mcPins().slice(), now = clNow(), all = [];
if(F && !ids.includes(F.comp)) ids.push(F.comp);
ids.forEach(id => { const m = CL.mc[id]; if(m) m.rows.forEach(x => all.push([id, x])); });
if(!all.length) return;
CL.mcStripAt = Date.now();
const side = t => { const T = clTeam(t), o = T.own || {}; return { key: T.key, name: T.name, s: T.slug || null, code: T.code, c1: o.c1 || null, c2: o.c2 || null }; };
const pack = e => ({ comp: e[0], id: e[1].id, h: side(e[1].h), a: side(e[1].a), ko: e[1].ko, ft: clPlayed(e[1]) ? e[1].ft : null, st: e[1].st });
const ahead = all.filter(e => !clPlayed(e[1]) && !/^(postponed|cancelled|suspended)$/.test(e[1].st) && e[1].ko > now - 2 * 3600e3).sort((p, q) => p[1].ko - q[1].ko);
const done = all.filter(e => clPlayed(e[1])).sort((p, q) => q[1].ko - p[1].ko);
const its = e => mchIsMine(F, e[0], e[1]), pick = [], add = e => { if(e && !pick.includes(e)) pick.push(e); };
ahead.filter(its).slice(0, 2).forEach(add); add(done.find(its));
ahead.slice(0, 4).forEach(add); done.slice(0, 3).forEach(add);
const W = { "fb.CL": 30, "fb.PL": 22, "fb.PD": 21, "fb.SA": 20, "fb.BL1": 20, "fb.FL1": 18, "fb.EL": 18, "fb.DED": 17, "fb.ECL": 12 };
const tbl = id => (CL.mc[id] && CL.mc[id].table) || [], pos = (id, key) => { const t = tbl(id).find(r => r.key === key); return t ? t.pos : null; };
const weight = e => { const n = tbl(e[0]).length || 20, ph = pos(e[0], e[1].h.key), pa = pos(e[0], e[1].a.key);
return (W[e[0]] || 8) + (ph && pa ? 20 * (2 * n - ph - pa) / (2 * n) : 6); };
const cards = Object.values(CL.card || {}).filter(d => d && d.card && Array.isArray(d.fixtures));
const callOf = fid => { for(const d of cards){ const c = d.mine && d.mine.calls && d.mine.calls[String(fid)]; if(c) return c; } return null; };
const onCard = fid => cards.some(d => d.card.status !== "done" && d.fixtures.some(f => String(f.id) === String(fid) && f.open));
let hero = null, why = "big";
const last = done.find(e => its(e) && now - e[1].ko < 30 * 3600e3), next = ahead.find(e => its(e) && e[1].ko < now + 7 * 864e5);
if(last || next){ hero = last || next; why = "club"; }
if(!hero) for(const d of cards){
const f = d.card.series === "week" ? d.fixtures.find(x => x.top && x.open) : null, e = f ? all.find(a => String(a[1].id) === String(f.id)) : null;
if(e){ hero = e; why = "top"; break; }
}
if(!hero){
const soon = ahead.filter(e => e[1].ko < now + 3 * 864e5).sort((p, q) => weight(q) - weight(p));
if(soon[0]){ hero = soon[0]; const ph = pos(hero[0], hero[1].h.key), pa = pos(hero[0], hero[1].a.key); why = ph && pa && ph <= 3 && pa <= 3 ? "table" : "big"; }
}
const H = hero ? Object.assign(pack(hero), { why, cn: mchComp(hero[0]).name, b: CL_BADGE[hero[0]] || null, club: why === "club" && F ? F.name : null,
call: callOf(hero[1].id), callable: onCard(hero[1].id), min: hero[1].min || null }) : null;
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const day = hero ? all.filter(e => e !== hero && e[0] === hero[0] && sameDay(e[1].ko, hero[1].ko) && !/^(postponed|cancelled|suspended)$/.test(e[1].st))
.sort((p, q) => p[1].ko - q[1].ko).slice(0, 9).map(e => Object.assign(pack(e), { cn: H.cn, b: H.b, min: e[1].min || null })) : [];
localStorage.setItem(MC_STRIP, JSON.stringify({ at: Date.now(), next: pick.map(pack), hero: H, day, club: F ? { comp: F.comp, key: F.key, name: F.name } : null }));
}catch(e){}
}
function mcHub(){
const seg = typeof LEAGUE_VIEW !== "undefined" && LEAGUE_VIEW ? LEAGUE_VIEW.seg : "callit";
if(seg !== "matches" && seg !== "tables") return clHome();
try{ if(!clBlocked() && !CL.cards && !CL.loading && !CL.err) clLoad(); }catch(e){}
return clHub(seg === "tables" ? mchTables() : mchMatches());
}
const mchShown = () => { const H = mchV(), p = mcPins(); return H && H.f && p.includes(H.f) ? [H.f] : p; };
const mchIsMine = (F, id, x) => !!F && F.comp === id && !!x && (x.h.key === F.key || x.a.key === F.key);
function mchNoPins(){
return '<div class="lgempty mch-none"><b>Nothing pinned yet</b><span>Pin the competitions you follow and their matches and tables come here, in your order.</span>' +
'<button class="b4btn dark" onclick="mchEdit()">Pin competitions</button></div>';
}
const mchOffline = () => '<div class="lgempty mch-none"><b>Not available right now</b><span>The matches and the tables live on the server. Check the connection and try again.</span>' +
'<button class="b4btn dark" onclick="mchRetry()">Try again</button></div>';
function mchNotes(none, failed){
return none.map(id => '<p class="mch-note">' + clBadge(id, 22) + '<span><b>' + clE(mchComp(id).name) + '</b> The fixtures arrive with the next sync.</span></p>').join("") +
(failed.length ? '<p class="mch-note"><span><b>' + failed.map(id => clE(mchComp(id).name)).join(", ") + '</b> Not available right now.</span>' +
'<button class="mch-retry" onclick="mchRetry()">Try again</button></p>' : "");
}
const MCH_DAY = 864e5;
function mchDay0(off){ const d = new Date(clNow()); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + (off | 0)); return d.getTime(); }
function mchDayOf(ms){ const d = new Date(ms); d.setHours(0, 0, 0, 0); return Math.round((d.getTime() - mchDay0(0)) / MCH_DAY); }
const mchDate = off => { const d = new Date(mchDay0(off)); return CL_DAYS[d.getDay()] + " " + d.getDate() + " " + CL_MONTHS[d.getMonth()]; };
const mchDayLabel = off => off === 0 ? "Today" : off === 1 ? "Tomorrow" : off === -1 ? "Yesterday" : mchDate(off);
function mchDayGo(d, rel){ audio(); mchFeel(); const H = mchV(); if(!H) return; H.d = Math.max(-60, Math.min(180, rel ? H.d + d : d)); render(); }
function mchDaysHTML(H){
const lab = mchDayLabel(H.d);
return '<div class="mch-days" role="group" aria-label="Day">' +
'<button class="mch-dstep" onclick="mchDayGo(-1,1)" aria-label="Day before">‹</button>' +
(H.d ? '<button class="mch-dayl" onclick="mchDayGo(0)" aria-label="' + clE(lab) + ', back to today"><b>' + clE(lab) + '</b><small>' + (Math.abs(H.d) > 1 ? "Back to today" : clE(mchDate(H.d))) + '</small></button>'
: '<span class="mch-dayl"><b>Today</b><small>' + clE(mchDate(0)) + '</small></span>') +
'<button class="mch-dstep" onclick="mchDayGo(1,1)" aria-label="Day after">›</button></div>';
}
function mchCell(x){
if(clPlayed(x)) return '<b>' + x.ft[0] + '–' + x.ft[1] + '</b><small>' + (x.st === "awarded" ? "Awd" : "FT") + '</small>';
if(x.st === "live") return '<b class="live">Live</b><small>' + (x.min ? x.min + "'" : "") + '</small>';
if(x.st === "paused") return '<b class="live">Live</b><small>HT</small>';
if(x.st === "postponed") return '<b>Off</b><small>Postponed</small>';
if(x.st === "cancelled" || x.st === "suspended") return '<b>–</b><small>' + (x.st === "cancelled" ? "Cancelled" : "Suspended") + '</small>';
return '<b>' + clTime(x.ko) + '</b>';
}
function mchRowHTML(id, x, F){
const H = clTeam(x.h), A = clTeam(x.a), mine = mchIsMine(F, id, x), done = clPlayed(x);
const w = done ? (x.ft[0] > x.ft[1] ? " wh" : x.ft[0] < x.ft[1] ? " wa" : "") : "";
const say = H.name + " v " + A.name + (done ? ", full time " + x.ft[0] + "–" + x.ft[1] : x.st === "live" || x.st === "paused" ? ", live"
: x.st === "postponed" ? ", postponed" : ", " + clTime(x.ko)) + (mine ? ", your club" : "");
const cc = clPair(H, A);
return '<button class="mch-row' + (mine ? " mine" : "") + (done ? " done" : "") + w + '" onclick="clMatchGo(\'' + id + '\',\'' + clE(x.id) + '\')" aria-label="' + clE(say) + '"' +
' style="--hc:' + cc[0].data + ';--ac:' + cc[1].data + '">' +
'<span class="h"><span class="n">' + clE(H.name) + '</span>' + clPatch(x.h, 24) + '</span>' +
'<span class="c">' + mchCell(x) + '</span>' +
'<span class="a">' + clPatch(x.a, 24) + '<span class="n">' + clE(A.name) + '</span></span></button>';
}
function mchSecHTML(id, games, F){
const C = mchComp(id);
return '<section class="mch-sec"><button class="mch-kick" onclick="clGo(\'comp\',{comp:\'' + id + '\'})">' + clBadge(id, 24) + '<b>' + clE(C.name) + '</b>' +
'<span class="mch-n">' + games.length + (games.length === 1 ? " match" : " matches") + '</span><span class="chev" aria-hidden="true">›</span></button>' +
'<div class="mch-list">' + games.map(x => mchRowHTML(id, x, F)).join("") + '</div></section>';
}
function mchEmptyDay(H, have){
const from = mchDay0(H.d + 1);
const next = have.reduce((b, e) => { const x = e[1].rows.find(r => r.ko >= from && r.st !== "cancelled"); return x && (b == null || x.ko < b) ? x.ko : b; }, null);
const when = H.d === 0 ? "today" : H.d === 1 ? "tomorrow" : H.d === -1 ? "yesterday" : "on " + mchDate(H.d);
return '<div class="lgempty mch-none mch-off"><b>A day off</b><span>No matches in your pinned leagues ' + when + '.</span>' +
(next != null ? '<button class="b4btn dark" onclick="mchDayGo(' + mchDayOf(next) + ')">Next match day ›</button>' : "") + '</div>';
}
function mchMatches(){
const H = mchV(), ids = mchShown(), F = mcFollow(), err = CL.mcHubErr || {};
if(!ids.length) return '<div class="mch-strip">' + mchChipsHTML() + '</div>' + mchNoPins();
const got = ids.map(id => [id, mchNeed(id)]), have = got.filter(e => e[1]);
const nav = '<div class="mch-strip">' + mchDaysHTML(H) + mchChipsHTML() + '</div>';
if(!have.length) return nav + (got.every(e => err[e[0]]) ? mchOffline() : '<div class="lgskel mch-skel"></div>');
if(have.length === got.length) mchStripSave();
const from = mchDay0(H.d), to = mchDay0(H.d + 1);
let secs = have.map(e => ({ id: e[0], games: e[1].rows.filter(x => x.ko >= from && x.ko < to)
.sort((p, q) => (mchIsMine(F, e[0], q) - mchIsMine(F, e[0], p)) || p.ko - q.ko || p.id - q.id) }));
const its = secs.find(s => s.games.some(x => mchIsMine(F, s.id, x)));
if(its) secs = [its].concat(secs.filter(s => s !== its));
const shown = secs.filter(s => s.games.length), waiting = got.some(e => !e[1] && !err[e[0]]);
const none = have.filter(e => !e[1].rows.length).map(e => e[0]), failed = got.filter(e => !e[1] && err[e[0]]).map(e => e[0]);
return nav + (shown.length ? shown.map(s => mchSecHTML(s.id, s.games, F)).join("") : waiting ? "" : mchEmptyDay(H, have)) +
(waiting ? '<div class="lgskel mch-skel sm"></div>' : "") + mchNotes(none, failed);
}
const mchForm = f => '<span class="mch-form" role="img" aria-label="Form: ' + f.join(" ") + '">' + f.map(r => '<i class="' + r.toLowerCase() + '"></i>').join("") + '</span>';
function mchTRow(id, m, t, F, spark){
const gd = t.gf - t.ga, mine = !!F && F.comp === id && F.key === t.key, z = clZoneOf(id, t.pos, m.table.length);
let sp = "";
if(spark){ try{ sp = clStr(mcCharts.sparkline(m, t.key)); }catch(e){ sp = ""; } }
return { pos: t.pos, crest: clPatch({ key: t.key, name: t.name }, 36), name: clE(clTeam(t).name), code: clTeamCode(t), me: mine, cls: "mch-srow" + (mine ? " mine" : ""), zone: z ? z.k : "",
go: "clClubGo('" + id + "','" + clE(t.key) + "')", say: clE(clTeam(t).name) + ", " + ordinal(t.pos) + ", " + clPts(t.pts) + (mine ? ", the club you follow" : ""),
sub: t.form.length ? mchForm(t.form) : "", vals: { pts: t.pts, p: t.p, gd: (gd > 0 ? "+" : "") + gd, sp } };
}
function mchTableCard(id, m, F){
const C = mchComp(id), err = (CL.mcHubErr || {})[id];
const spark = !!m && typeof mcCharts !== "undefined" && !!mcCharts && typeof mcCharts.sparkline === "function";
const sub = m && m.rows.length ? (C.cup ? "League stage" : clRkLabel(clMcNowRound(m.rows))) : "";
const fold = mchFolded(id);
const head = '<div class="mch-thead"><button class="mch-tfold" onclick="mchFold(\'' + id + '\')" aria-expanded="' + !fold + '">' + clBadge(id, 28) +
'<span class="mch-tn"><b>' + clE(C.name) + '</b>' + (sub ? '<small>' + clE(sub) + '</small>' : "") + '</span>' +
'<span class="mch-chev" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></span></button>' +
'<button class="mch-full" onclick="clGo(\'comp\',{comp:\'' + id + '\'})">Full table ›</button></div>';
let body;
if(!m) body = err ? '<p class="mch-tempty">Not available right now. <button class="mch-retry" onclick="mchRetry()">Try again</button></p>' : '<div class="lgskel mch-skel sm"></div>';
else if(!m.table.length) body = '<p class="mch-tempty">' + (m.rows.length ? "The table starts with the league stage." : "The fixtures arrive with the next sync.") + '</p>';
else {
const T = m.table, top = T.slice(0, 5), me = F && F.comp === id ? T.find(t => t.key === F.key) : null, Z = {};
const rows = top.map(t => mchTRow(id, m, t, F, spark));
if(me && !top.includes(me)) rows.push({ gap: true }, mchTRow(id, m, me, F, spark));
rows.forEach(r => { const z = r.zone && clZoneOf(id, r.pos, T.length); if(z && !Z[z.k]) Z[z.k] = { label: z.label, c: CL_ZCOL[z.k] || "top", s: CL_ZSTR[z.k] || 1 }; });
body = stdHTML({ label: C.name + ", the top of the table", key: "mch:" + id, cls: "mch-std", head: "Club", pin: "crest", nameW: 124, codeW: 64, zones: Z, rows,
cols: [{ k: "pts", h: "Pts", b: true, w: 50, a: "points" }, { k: "p", h: "GP", w: 46, a: "played" }, { k: "gd", h: "GD", w: 50, a: "goal difference" }].concat(spark ? [{ k: "sp", h: "Season", w: 100 }] : []) });
}
return '<section class="mch-tcard' + (spark ? " spark" : "") + (fold ? " folded" : "") + '">' + head + (fold ? "" : body) + '</section>';
}
const MC_FOLD = "ball4-mc-fold";
function mchFolded(id){ try{ return (JSON.parse(localStorage.getItem(MC_FOLD) || "[]") || []).includes(id); }catch(e){ return false; } }
function mchFold(id){
audio();
try{ let a = JSON.parse(localStorage.getItem(MC_FOLD) || "[]"); if(!Array.isArray(a)) a = []; a = a.includes(id) ? a.filter(x => x !== id) : a.concat(id); localStorage.setItem(MC_FOLD, JSON.stringify(a)); }catch(e){}
render();
}
function mchTables(){
const ids = mchShown(), F = mcFollow();
if(typeof mcCharts === "undefined") mcNeed();
return (ids.length ? ids.map(id => mchTableCard(id, mchNeed(id), F)).join("") : mchNoPins()) + clMcEntryHTML();
}
function mchChipsHTML(){
const H = mchV(), pins = mcPins();
return '<div class="mch-chips" role="group" aria-label="Pinned competitions">' + pins.map(id => {
const C = mchComp(id), on = !!H && H.f === id;
return '<button class="mch-chip' + (on ? " on" : "") + '" aria-pressed="' + on + '" onclick="mchChip(\'' + id + '\')" title="' + clE(C.name) + '">' +
clBadge(id, 28) + '<span>' + clE(C.nick || C.name) + '</span></button>';
}).join("") + '<button class="mch-chip mch-editchip" onclick="mchEdit()" aria-label="Edit the pinned competitions">' + (typeof ico === "function" ? ico("pencil") : "") + '<span>Edit</span></button></div>';
}
function mchChip(id){ audio(); mchFeel(); const H = mchV(); if(!H) return; H.f = H.f === id ? null : id; render(); }
function mchEdit(){ audio(); sheet(mchEditHTML()); }
function mchEditDone(){ audio(); closeSheet(); }
function mchEditHTML(){
const pins = mcPins(), tick = typeof ico === "function" ? ico("check") : "";
const row = (C, order) => {
const on = pins.includes(C.id), i = pins.indexOf(C.id);
return '<div class="mch-erow' + (on ? " on" : "") + '"><button class="mch-pin" onclick="mcPinToggle(\'' + C.id + '\')" aria-pressed="' + on + '">' + clBadge(C.id, 28) +
'<b>' + clE(C.name) + '</b><span class="mch-tick" aria-hidden="true">' + (on ? tick : "") + '</span></button>' +
(order ? '<button class="mch-up" onclick="mchPinUp(\'' + C.id + '\')" aria-label="Move ' + clE(C.name) + ' up"' + (i === 0 ? " disabled" : "") + '>▲</button>' : "") + '</div>';
};
return '<div class="mch-editsheet"><h2>Your competitions</h2><p>Pin the ones you follow. They lead Matches and Tables, in this order.</p>' +
(pins.length ? b4Sec("Pinned, in order") + pins.map(id => row(mchComp(id), true)).join("") : "") +
MCH_GROUPS.map(g => b4Sec(g[1]) + CL_COMPS.filter(C => C.group === g[0]).map(C => row(C, false)).join("")).join("") +
'<button class="b4btn gold" onclick="mchEditDone()">Done</button></div>';
}
const CL_DARTS = {
"darts-wc-2027": { name: "World Darts Championship", short: "The Worlds", sub: "Every match from 11 Dec, your champion, the last 32 to fill",
follow: "The World Darts Championship: every match, your champion and the last 32",
plan: "127 matches from Fri 11 Dec to Sun 3 Jan, by the day. Your champion pick is open until the last 32 begins; then you fill in the last 32.",
until: Date.parse("2027-01-06T12:00:00Z") } };
const clDarts = s => Object.prototype.hasOwnProperty.call(CL_DARTS, clStr(s));
const clDartsLive = s => clDarts(s) && clNow() < CL_DARTS[s].until;
const clDF = f => !!f && f.sport === "darts";
const clKD = k => !!k && !!k.card && (k.card.sport === "darts" || clDarts(k.card.series));
const clDartsCard = c => !!c && (c.sport === "darts" || clDarts(c.series));
const CL_STAGE = { R1: "First round", R2: "Second round", R3: "Last 32", R4: "Last 16", QF: "Quarter-final", SF: "Semi-final", F: "The final" };
const CL_STAGES = ["R1", "R2", "R3", "R4", "QF", "SF", "F"];
const CL_FIRST_TO = { R1: 3, R2: 3, R3: 4, R4: 4, QF: 5, SF: 6, F: 7 };
const clBestOf = n => "Best of " + (2 * n - 1) + " sets";
const CL_DARTS_RULES = "<b>The rules:</b> the right winner 2 points; the sets one off as well (4–2 on 4–3) 1 more; the exact sets 2 more " +
"(5 in all). The right winner that fewer than 1 in 5 of BALL called: 1 more. Your armband doubles one match a day. " +
"Your champion: 10 if they win it, 4 if they lose the final. Fill the last 32: a right pick is 1 in the last 32, 2 in the last 16, " +
"4 in the quarter-finals, 8 in the semis, 16 in the final.";
function clSurname(n){
const w = clStr(n).trim().split(/\s+/);
if(w.length < 2) return w[0] || "";
const s = w.slice(1).join(" ");
return s.charAt(0).toUpperCase() + s.slice(1);
}
function clFlag(p, h){
const c = clStr(p && p.flag).replace(/[^a-z-]/g, "");
const w = Math.round(h * 1.5);
return c ? '<img class="cl-flag" src="assets/natflags/' + c + '.png" alt="" style="height:' + h + 'px;min-width:' + w + 'px" onerror="this.style.visibility=\'hidden\'">'
: '<span class="cl-flag cl-noflag" style="height:' + h + 'px;width:' + w + 'px" aria-hidden="true"></span>';
}
const clSideIcon = (f, side, px) => clDF(f) ? clFlag(f[side], Math.round(px * .68)) : clPatch(f[side], px);
const CL_DARTS_SVG = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/></svg>';
const clDartsIco = () => '<span class="cl-dico">' + CL_DARTS_SVG + '</span>';
function clDartsMatchHTML(k, f, i, n, mine){
const A = f.home || {}, B = f.away || {}, c = mine.calls[f.id], open = clOpen(f), ft = +f.first_to || CL_FIRST_TO[f.stage] || 4;
const d = new Date(f.ko), fin = f.ft && (f.status === "finished" || f.status === "awarded");
const tag = String(mine.arm) === String(f.id) ? '<span class="cl-tag gold">Armband ×2</span>' : "";
const when = fin ? '<span class="cl-vsx sc">' + f.ft[0] + '–' + f.ft[1] + '</span>' : f.status === "live" || f.status === "paused" ? '<span class="cl-vsx live">On now</span>'
: '<span class="cl-vsx">' + clTime(f.ko) + '</span>';
const side = P => '<div class="cl-side cl-dside">' + clFlag(P, 30) + '<b>' + clE(P.name) + '</b><small>' + (P.seed ? "Seed " + (P.seed | 0) : "&nbsp;") + '</small></div>';
const head = '<div class="cl-meta"><span>' + CL_DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + CL_MONTHS[d.getMonth()] + ' · ' + clE(CL_STAGE[f.stage] || "Match") + '</span>' + tag + '</div>' +
'<div class="cl-vs">' + side(A) + when + side(B) + '</div>' +
'<div class="cl-dfmt">' + clBestOf(ft) + (open ? ' · locks ' + clTime(f.ko) : "") + ' · match ' + (i + 1) + ' of ' + n + '</div>';
if(!open){
const p = mine.points[f.id], arm = String(mine.arm) === String(f.id);
return '<div class="b4card dark cl-pick cl-dpick cl-lock">' + head +
'<div class="cl-locked">' + (clStatusSay(f, k, true) || (fin ? "Result " + f.ft[0] + " – " + f.ft[1] + " in sets"
: "Locked · the session started " + clTime(f.ko))) + '</div>' +
'<div class="cl-mycall">' + (c ? 'Your call <b>' + c[0] + ' – ' + c[1] + '</b>' : 'No call') + (p ? ' · <b>' + (p[0] > 0 ? "+" : "") + clPtsSay(p[0], arm, clArmX(k)) + '</b> pts' : "") + '</div></div>';
}
const cols = ft <= 5 ? ft : Math.ceil(ft / 2);
const row = (P, home) => {
let b = "";
for(let l = 0; l < ft; l++){
const h = home ? ft : l, a = home ? l : ft, sel = !!c && c[0] === h && c[1] === a;
b += '<button class="' + (sel ? "sel" : "") + '" aria-pressed="' + sel + '" onclick="clDartsCall(' + h + ',' + a + ')" aria-label="' + clE(P.name) + ' wins ' + ft + ' sets to ' + l + '">' + ft + '–' + l + '</button>';
}
return '<div class="cl-drow"><span class="cl-dwho">' + clFlag(P, 13) + '<b>' + clE(clSurname(P.name)) + ' wins</b></span>' +
'<div class="cl-dsets" style="grid-template-columns:repeat(' + cols + ',1fr)">' + b + '</div></div>';
};
const read = !c ? "No call yet. Tap who wins, and by how many sets." : '<b>' + clE(clSurname(c[0] > c[1] ? A.name : B.name)) + '</b> to win <b>' + Math.max(c[0], c[1]) + '–' + Math.min(c[0], c[1]) + '</b>';
return '<div class="b4card dark cl-pick cl-dpick">' + head + row(A, true) + row(B, false) +
'<div class="cl-read" aria-live="polite">' + read + '</div></div>';
}
function clDartsActHTML(f, mine, k){
const c = mine.calls[f.id], armOn = !!(k.rules && k.rules.armband), here = String(mine.arm) === String(f.id);
const armF = !here && mine.arm != null ? (k.fixtures || []).find(x => String(x.id) === String(mine.arm)) : null;
const pill = c ? b4Btn("Call it " + c[0] + "–" + c[1] + " ›", "clNext()") : b4Btn("Next match ›", "clNext()", "dark");
const arm = armOn ? '<button class="cl-arm' + (here ? " on" : "") + '" onclick="clArm()" aria-pressed="' + here + '" aria-label="Armband, doubles this match"><span class="cl-c">C</span><small>×' + k.rules.armband + '</small></button>' : "";
const note = !armOn ? "" : '<p class="cl-armnote">' + (here ? "<b>Armband</b> on this match: its points count double. Tap C to take it off."
: armF ? "<b>Armband:</b> on " + clE(clSurname(armF.home.name)) + " – " + clE(clSurname(armF.away.name)) + "." + (clOpen(armF) ? " Tap C to move it here." : " That session has started, so it stays.")
: "<b>Armband:</b> one match a day counts double. Tap C to put it here.") + '</p>';
return '<div class="cl-act">' + arm + pill + '</div>' + note + clWaitNote(mine);
}
function clDartsCall(h, a){
audio(); try{ buzz(12); }catch(e){}
const { id, f } = clCur(), i = CL.i[id] || 0;
if(!clOpen(f)) return;
if(typeof PLScore !== "undefined" && PLScore.validDarts && !PLScore.validDarts(h, a, +f.first_to)) return;
clPut(id, f.id, h, a);
render();
clearTimeout(clNextT);
clNextT = setTimeout(() => { const v = clV(); if(v.s === "card" && v.card === id && (CL.i[id] || 0) === i) clNext(true); }, 320);
}
function clDartsWaitHTML(t){
const lab = clStr(t.label).split(" · ");
return '<div class="b4card dark cl-next cl-dwait"><span class="cl-kick">' + clE(clSeriesName(t.series, t.series_name)) + '</span>' +
'<h2>' + clE(lab[1] || "Next up") + '</h2><p class="cl-when">' + clE(lab[0]) + '. The matches go on here as soon as the round before has been played: ' +
'you call the sets of each one until its session starts.</p>' + b4Btn(clChampMine() ? "Your champion ›" : "Pick your champion ›", "clChampGo()") + '</div>';
}
function clChampLoad(force){
if(!force && !clOnce("champ", 60000)) return;
clRpc("pl_champion", { p_series: "darts-wc-2027" }).then(d => { if(d && d.ok){ CL.champ = d; clRedraw(); } }).catch(() => {});
}
const clChampMine = () => !!(CL.champ && CL.champ.mine && CL.champ.mine.key);
const clChampP = key => ((CL.champ && CL.champ.field) || []).find(p => p.key === key) || ((CL.dadmin && CL.dadmin.field) || []).find(p => p.key === key) || null;
const clNorm = s => clStr(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
function clChampGo(){ clGo("champ", { from: clV(), q: "" }); clChampLoad(true); }
function clNewDarts(){ if(!clNeedName()) return; clGo("new", { pick: "darts-wc-2027", series: "darts-wc-2027", darts: true, comps: [], teams: [], from: clV() }); }
const clDartsLeagues = () => (CL.leagues || []).filter(l => clDarts(l.series));
function clChampHTML(){
const q = CL.champ;
if(!q || !clDartsLive("darts-wc-2027")) return "";
const me = q.mine ? clChampP(q.mine.key) : null, lg = clDartsLeagues();
const who = P => '<div class="cl-champpick">' + clFlag(P, 22) + '<span><b>' + clE(P.name) + '</b><small>' + (P.out ? "Knocked out" : P.seed ? "Seed " + (P.seed | 0) : "Unseeded") + '</small></span></div>';
let body;
if(q.settled){
const W = clChampP(q.winner), pts = q.mine && q.mine.points != null ? q.mine.points | 0 : 0;
body = '<h2>' + (W ? clE(W.name) : "The champion") + ' won it</h2>' + (me ? who(me) + '<p class="cl-when">Your pick: <b>' + pts + ' point' + (pts === 1 ? "" : "s") + '</b>.</p>' : '<p class="cl-when">You had no pick this time.</p>');
}else if(q.locked){
body = '<h2>Your champion</h2>' + (me ? who(me) + '<p class="cl-when">' + (me.out ? "Out, so no points from the pick. Every match still counts." : "Still in. 10 points if they win it, 4 if they lose the final.") + '</p>'
: '<p class="cl-when">The picks closed when the last 32 began. Every match still counts.</p>') + b4Btn("How BALL picked ›", "clChampGo()", "dark");
}else{
body = '<h2>' + (me ? "Your champion" : "Pick your champion") + '</h2>' + (me ? who(me) : '<p class="cl-when">One player to win the World Championship: 10 points if they do, 4 if they lose the final.</p>') +
'<div class="cl-champtime"><small>Picks close in</small><b data-cl-until="' + q.lock + '">' + clLeft(q.lock)[0] + '</b></div>' +
b4Btn(me ? "Change your pick ›" : "Pick your champion ›", "clChampGo()");
}
return '<div class="b4card dark cl-next cl-champ"><span class="cl-kick">' + clDartsIco() + ' The World Darts Championship</span>' + body +
(lg.length ? "" : '<button class="cl-also" onclick="clNewDarts()">+ Start a darts league for your group</button>') + '</div>';
}
function clChampPage(v){
const q = CL.champ;
const body = !q ? (CL.err ? '<div class="lgempty"><b>Not available right now.</b><span>Check the connection and try again.</span></div>' : '<div class="lgskel"></div>') : clChampBodyHTML(v, q);
return b4Page({ title: "Your champion", ctx: "The World Darts Championship", back: "clBack()", cls: "clpage cl-champpage", body });
}
function clChampBodyHTML(v, q){
const me = q.mine ? clChampP(q.mine.key) : null, d = new Date(q.lock);
const when = isNaN(d) ? "" : CL_DAYS[d.getDay()] + " " + d.getDate() + " " + CL_MONTHS[d.getMonth()] + " at " + clTime(q.lock);
let h = '<div class="b4card dark cl-champ cl-champbig">' + (me ? '<span class="cl-kick">Your pick</span><div class="cl-champpick big">' + clFlag(me, 34) + '<span><b>' + clE(me.name) + '</b><small>' +
(me.out ? "Knocked out" : me.seed ? "Seed " + (me.seed | 0) : "Unseeded") + '</small></span></div>'
: '<span class="cl-kick">No pick yet</span><h2>Who wins the Worlds?</h2>') +
(q.settled ? '<p class="cl-when">' + clE((clChampP(q.winner) || {}).name || "The champion") + ' won it. Your pick: <b>' + (q.mine && q.mine.points != null ? q.mine.points | 0 : 0) + ' points</b>.</p>'
: q.locked ? '<p class="cl-when">The picks closed when the last 32 began.</p>'
: '<div class="cl-champtime"><small>Picks close in</small><b data-cl-until="' + q.lock + '">' + clLeft(q.lock)[0] + '</b><span>' + when + '</span></div>') +
'<p class="cl-champrule">10 points if your pick wins it, 4 if they lose the final. ' + (q.locked ? "" : "Change it as often as you like until the picks close.") + '</p></div>';
if(!q.locked){
h += b4Q("Pick from the players still in") +
'<input id="clchq" class="cl-input" type="search" autocomplete="off" placeholder="Search a name or a country" value="' + clE(v.q || "") + '" oninput="clChampFind(this.value)" aria-label="Search the players">' +
'<div id="clchlist" class="cl-champlist">' + clChampListHTML(v) + '</div>';
}else if(q.popular && q.popular.length){
h += b4Sec("How BALL picked") + '<div class="cl-champlist">' + q.popular.map(x => {
const P = clChampP(x.key) || { name: x.key };
return '<div class="cl-tpick' + (P.out ? " out" : "") + '">' + clFlag(P, 16) + '<b>' + clE(P.name) + '</b><span class="cl-pn">' + (x.n | 0) + '</span></div>';
}).join("") + '</div><p class="cl-sum">' + (q.picks | 0) + ' picks in all.</p>';
}
return h + clChampLeaguesHTML();
}
function clChampListHTML(v){
const q = CL.champ, mine = q && q.mine ? q.mine.key : null, s = clNorm(v.q);
let F = (q && q.field) || [];
if(s) F = F.filter(P => clNorm(P.name).includes(s) || clNorm(P.flag).replace(/-/g, " ").includes(s));
else if(!v.all) F = F.filter(P => P.seed || P.key === mine);
const still = ((q && q.field) || []).filter(P => !P.out).length;
if(!F.length) return '<p class="cl-sum">No player by that name. Try the surname only.</p>';
return F.slice(0, 140).map(P => '<button class="cl-tpick' + (P.key === mine ? " on" : "") + (P.out ? " out" : "") + '"' + (P.out ? " disabled" : "") +
' onclick="clChampPick(\'' + clE(P.key) + '\')" aria-pressed="' + (P.key === mine) + '">' + clFlag(P, 16) + '<b>' + clE(P.name) + '</b>' +
'<span class="cl-pn">' + (P.out ? "Out" : P.key === mine ? "Your pick" : P.seed ? "Seed " + (P.seed | 0) : "") + '</span></button>').join("") +
(!s && !v.all ? '<button class="cl-also" onclick="clChampAll()">+ All ' + still + ' still in</button>' : "");
}
function clChampFind(x){
const v = clV(); v.q = x;
const el = document.getElementById("clchlist"); if(el) el.innerHTML = clChampListHTML(v);
}
function clChampAll(){ audio(); const v = clV(); v.all = true; const el = document.getElementById("clchlist"); if(el) el.innerHTML = clChampListHTML(v); }
const CL_CHAMP_CODES = { locked: "The picks have closed: the last 32 has started.", out: "That player is out of the tournament.",
unknown_player: "That player isn't in the field.", slow_down: "That's a lot of changes. Try again in a few minutes.", not_signed_in: "Sign in to pick a champion." };
async function clChampPick(key){
audio();
if(CL.champBusy) return;
const q = CL.champ; if(!q || q.locked) return;
if(q.mine && q.mine.key === key) return;
CL.champBusy = true;
try{
const d = await clRpc("pl_champion_pick", { p_series: "darts-wc-2027", p_player: key });
if(d.ok){
q.mine = { key: d.key, points: null, at: clNow() };
try{ buzz(18); }catch(e){}
toast("Your champion: " + clStr(d.name));
const el = document.getElementById("clchlist"); if(el && clV().s === "champ") render(); else clRedraw();
}else toast(CL_CHAMP_CODES[d.code] || "Couldn't save that. Try again.", true);
if(d.code === "locked") clChampLoad(true);
}catch(e){ toast("Couldn't save that. Check the connection and try again.", true); }
CL.champBusy = false;
}
function clChampLeaguesHTML(){
const L = clDartsLeagues();
return b4Sec("Your darts leagues") + (L.length ? L.map(l => '<button class="cl-lrow" onclick="clGo(\'table\',{league:\'' + clE(l.id) + '\'})"><span class="cl-pos"><b>' + (l.pos || "–") + '</b><small>of ' + (l.members | 0) + '</small></span>' +
'<span class="m"><b>' + clE(l.name) + '</b><small>' + (l.pts || 0) + ' pts · code ' + clE(clCode(l.code)) + '</small></span><span class="chev">›</span></button>').join("")
: '<div class="b4card cream cl-empty"><b>Play it with your group</b><span>Start a darts league and share the code: everyone calls the sets of every match, picks a champion and fills in the last 32.</span></div>') +
'<div class="cl-two">' + b4Btn("New darts league", "clNewDarts()", "dark") + b4Btn("Join with code", "clGo('join')", "dark") + '</div>';
}
function clChampBoardHTML(id){
CL.cb = CL.cb || {};
if(clOnce("cb:" + id, 45000)) clRpc("pl_champion_board", { p_league: id }).then(d => { if(d && d.ok){ CL.cb[id] = d; clRedraw(); } }).catch(() => {});
const b = CL.cb[id];
if(!b || !(b.members || []).length) return "";
const n = b.members.filter(m => m.picked).length;
const rows = b.members.map(m => {
const P = m.pick;
const pick = P ? '<span class="cl-cbpick' + (P.out ? " out" : "") + '">' + clFlag(P, 13) + clE(clSurname(P.name)) + '</span>'
: '<span class="cl-cbpick wait">' + (m.picked ? "Picked" : "No pick yet") + '</span>';
return '<div class="cl-cbrow' + (m.me ? " me" : "") + '">' + clCrest(m, 24) + '<b>' + clE(m.display_name) + '</b>' + pick +
(m.points != null ? '<span class="cl-cbpts">+' + (m.points | 0) + '</span>' : "") + '</div>';
}).join("");
return '<div class="b4card dark cl-cboard"><div class="cl-cbhead"><span class="cl-kick">' + clDartsIco() + ' Champion picks</span><small>' +
(b.locked ? "10 for the winner, 4 for the runner-up" : n + " of " + b.members.length + " picked · shown when the last 32 starts, in <b data-cl-until=\"" + b.lock + "\">" + clLeft(b.lock)[0] + "</b>") + '</small></div>' + rows +
(b.locked ? "" : b4Btn(clChampMine() ? "Change your pick ›" : "Pick your champion ›", "clChampGo()", "dark")) + '</div>';
}
function clDartsPointsSheet(){
sheet('<h2>How points work</h2><p class="pgsheetp">Every match of the Worlds, you call the sets: who wins, and by how much.</p>' +
'<div class="std-legend cl-pointskey">' + [["2", "The right winner"], ["+1", "The sets one off as well: <span style=\"white-space:nowrap\">4–2 on a 4–3</span>"], ["+2", "The exact sets as well: 5 in all"],
["+1", "The right winner that fewer than 1 in 5 of BALL called"], ["×2", "Your armband doubles one match a day"],
["10", "Your champion wins the Worlds"], ["4", "Your champion loses the final"],
["1", "Fill the last 32: a right pick in the last 32"], ["2", "In the last 16"], ["4", "In the quarter-finals"], ["8", "In the semi-finals"],
["16", "The right winner of the final"]].map(k => '<div class="std-lg"><span class="std-lk">' + k[0] + '</span><span>' + k[1] + '</span></div>').join("") + '</div>' +
'<p class="pgsheetp">Every match of a session locks when the session starts. Level on points: more exact sets, then more right winners.</p>' +
b4Btn("Close", "closeSheet()", "dark"));
}
const CL_BR_ROUNDS = [["R3", "Last 32", 16], ["R4", "Last 16", 8], ["QF", "Quarter-finals", 4], ["SF", "Semi-finals", 2], ["F", "The final", 1]];
const CL_BR_PREV = { R4: "R3", QF: "R4", SF: "QF", F: "SF" };
const CL_BR_PTS = { R3: 1, R4: 2, QF: 4, SF: 8, F: 16 };
function clBrLoad(force){
if(!force && !clOnce("br", 60000)) return;
clRpc("pl_bracket", { p_series: "darts-wc-2027" }).then(d => {
if(!d || !d.ok) return;
const keep = CL.br && (CL.br.dirty || CL.br.busy) ? CL.br.picks : null;
CL.br = d; CL.br.picks = keep || clBrMine(d);
clRedraw();
}).catch(() => {});
}
const clBrMine = d => { const o = {}; Object.keys(d.mine || {}).forEach(k => { o[k] = d.mine[k][0]; }); return o; };
const clBrP = key => ((CL.br && CL.br.players) || []).find(p => p.key === key) || clChampP(key) || { key, name: clStr(key).replace(/^dp:/, "") };
const clBrSlot = (st, p) => ((CL.br && CL.br.slots) || []).find(s => s.stage === st && +s.pos === p) || null;
const clBrCount = () => Object.keys((CL.br && CL.br.picks) || {}).length;
function clBrOpts(st, p){
const prev = CL_BR_PREV[st];
if(!prev){ const s = clBrSlot(st, p); return s ? [s.a || null, s.b || null] : [null, null]; }
const m = CL.br.picks || {};
return [m[prev + ":" + (2 * p - 1)] || null, m[prev + ":" + (2 * p)] || null];
}
function clBrPrune(){
const m = CL.br.picks;
CL_BR_ROUNDS.slice(1).forEach(([st, , n]) => { for(let p = 1; p <= n; p++){ const k = st + ":" + p; if(m[k] && !clBrOpts(st, p).includes(m[k])) delete m[k]; } });
}
function clBrState(st, p, key){
const s = clBrSlot(st, p);
if(s && s.w) return s.w === key ? "right" : "wrong";
return clBrP(key).out ? "dead" : "alive";
}
const clBrAlive = () => Object.keys((CL.br && CL.br.picks) || {}).filter(k => { const [st, p] = k.split(":"); return clBrState(st, +p, CL.br.picks[k]) === "alive"; }).length;
let clBrT = 0;
function clBrPick(st, p, key){
audio();
const B = CL.br; if(!B || !B.open) return;
const k = st + ":" + p;
if(B.picks[k] === key) return;
B.picks[k] = key; clBrPrune(); B.dirty = true; B.state = "wait";
try{ buzz(10); }catch(e){}
render();
clearTimeout(clBrT); clBrT = setTimeout(clBrSave, 700);
}
async function clBrSave(){
const B = CL.br; if(!B || !B.dirty) return;
if(B.busy){ clearTimeout(clBrT); clBrT = setTimeout(clBrSave, 600); return; }
B.busy = true; B.dirty = false;
let msg = null;
try{
const d = await clRpc("pl_bracket_save", { p_series: "darts-wc-2027", p_picks: Object.assign({}, B.picks) });
if(d.ok) B.state = B.dirty ? "wait" : "saved";
else{
B.state = "error";
msg = { locked: "Fill the last 32 has closed: the last 32 has started.", not_open: "It opens when all 32 places are known.",
slow_down: "That's a lot of changes. Try again in a few minutes." }[d.code] || "Couldn't save that. Try again.";
if(d.code === "locked" || d.code === "not_open"){ B.picks = null; clBrLoad(true); }
}
}catch(e){ B.state = "error"; B.dirty = true; msg = "Not saved yet: check the connection, then tap a pick again."; }
B.busy = false;
if(msg) toast(msg, true);
if(clV().s === "brk") render(); else clRedraw();
}
function clBrGo(){ clGo("brk", { from: clV() }); clBrLoad(true); }
const clBrWhen = ms => { const d = new Date(ms); if(isNaN(d)) return ""; return CL_DAYS[d.getDay()] + " " + d.getDate() + " " + CL_MONTHS[d.getMonth()] + " " + clTime(ms); };
function clBrHTML(){
const B = CL.br;
if(!B || !clDartsLive("darts-wc-2027")) return "";
if(!B.picks) B.picks = clBrMine(B);
const row = (sub, tag) => '<button class="cl-lrow" onclick="clBrGo()"><span class="cl-pos cl-dark">' + clDartsIco() + '</span>' +
'<span class="m"><b>Fill the last 32</b><small>' + sub + '</small></span><span class="st">' + tag + '</span><span class="chev">›</span></button>';
if(B.locked) return row((B.points | 0) + " point" + ((B.points | 0) === 1 ? "" : "s") + " · " + clBrAlive() + " picks still alive", '<span class="cl-tag ghost">Closed</span>');
if(!B.open) return row("Opens when all 32 places are known · " + (B.known | 0) + " of 32 so far", '<span class="cl-tag ghost">Soon</span>');
const n = clBrCount();
return '<div class="b4card dark cl-next cl-champ cl-brcard"><span class="cl-kick">' + clDartsIco() + ' The World Darts Championship</span>' +
'<h2>' + (n >= 31 ? "Your last 32 is in" : "Fill the last 32") + '</h2><p class="cl-when">' + (n ? n + " of 31 picked. " : "") +
'Who wins each match, up to the final: 1, 2, 4, 8 and 16 points a right pick, round by round.</p>' +
'<div class="cl-champtime"><small>Closes in</small><b data-cl-until="' + B.lock + '">' + clLeft(B.lock)[0] + '</b></div>' +
b4Btn(n ? (n >= 31 ? "Check your picks ›" : "Carry on ›") : "Fill the last 32 ›", "clBrGo()") + '</div>';
}
function clBrPage(v){
const B = CL.br;
const body = !B ? (CL.err ? '<div class="lgempty"><b>Not available right now.</b><span>Check the connection and try again.</span></div>' : '<div class="lgskel"></div>') : clBrBodyHTML(B);
return b4Page({ title: "Fill the last 32", ctx: "The World Darts Championship", back: "clBack()", cls: "clpage cl-brpage", body });
}
function clBrBodyHTML(B){
if(!B.picks) B.picks = clBrMine(B);
const n = clBrCount();
const save = { wait: "Saving…", saved: "Saved", error: "Not saved" }[B.state] || (n ? "Saved" : "");
let h = '<div class="b4card dark cl-champ cl-champbig cl-brhead">';
if(B.locked){
h += '<span class="cl-kick">Your last 32</span><h2>' + (B.points | 0) + ' point' + ((B.points | 0) === 1 ? "" : "s") + '</h2>' +
'<p class="cl-when">' + (n ? n + " picks · " + clBrAlive() + " still alive." : "You didn't fill it in this time. Every match still counts.") + ' It closed when the last 32 began.</p>';
}else if(B.open){
h += '<span class="cl-kick">Your last 32</span><h2>' + n + ' of 31 picked</h2>' +
'<div class="cl-champtime"><small>Closes in</small><b data-cl-until="' + B.lock + '">' + clLeft(B.lock)[0] + '</b><span>' + clBrWhen(B.lock) + ', when the last 32 begins' +
'</span>' + (save ? '<span class="cl-brsave ' + (B.state || "saved") + '">' + save + '</span>' : "") + '</div>';
}else{
h += '<span class="cl-kick">Not open yet</span><h2>The last 32 isn\'t set yet</h2><p class="cl-when">' + (B.known | 0) + ' of its 32 places are known. ' +
'It opens when all of them are, after the second round (about 23 Dec), and closes when the last 32 begins.</p>';
}
h += '<p class="cl-champrule">A right pick: 1 point in the last 32, 2 in the last 16, 4 in the quarter-finals, 8 in the semis, 16 for the winner of the final. ' +
(B.locked ? "" : "Pick the winner of each last-32 match, then pick on from your own picks.") + '</p></div>';
if(!B.open && !B.locked) return h + b4Btn(clChampMine() ? "Your champion ›" : "Pick your champion ›", "clChampGo()", "dark");
CL_BR_ROUNDS.forEach(([st, name, cnt]) => {
const got = Array.from({ length: cnt }, (x, j) => B.picks[st + ":" + (j + 1)]).filter(Boolean).length;
h += b4Sec(name) + '<p class="cl-brsub">' + CL_BR_PTS[st] + (CL_BR_PTS[st] === 1 ? " point" : " points") + (st === "F" ? " for the winner" : " a right pick") +
(B.locked ? "" : ' · <b>' + got + ' of ' + cnt + '</b> picked') + '</p><div class="cl-brr">';
for(let p = 1; p <= cnt; p++) h += clBrMatchHTML(B, st, p);
h += '</div>';
});
return h;
}
function clBrMatchHTML(B, st, p){
const s = clBrSlot(st, p) || {}, k = st + ":" + p, mine = B.picks[k];
const head = '<div class="cl-brh"><b>' + (st === "F" ? "The final" : "Match " + p) + '</b><span>' +
(s.ft ? "Result " + s.ft[0] + "–" + s.ft[1] : s.ko ? clBrWhen(s.ko) : "") + '</span></div>';
const who = (P, cls, tail) => '<div class="cl-tpick ' + cls + '">' + clFlag(P, 16) + '<b>' + clE(P.name) + '</b><span class="cl-pn">' + tail + '</span></div>';
if(B.locked){
const pl = [s.a, s.b].map(x => x ? who(clBrP(x), s.w ? (s.w === x ? "on" : "out") : "", s.w === x ? "Through" : clBrP(x).seed ? "Seed " + clBrP(x).seed : "")
: '<div class="cl-brwait">To be decided</div>').join("");
let mineH = '<div class="cl-brmine"><span>No pick</span></div>';
if(mine){
const P = clBrP(mine), stt = clBrState(st, p, mine);
const tag = stt === "right" ? '<span class="cl-tag gold">+' + CL_BR_PTS[st] + '</span>' : stt === "wrong" ? '<span class="cl-tag ghost">0</span>'
: stt === "dead" ? '<span class="cl-tag red">Out</span>' : '<span class="cl-tag ghost">Still in</span>';
mineH = '<div class="cl-brmine' + (stt === "dead" ? " dead" : "") + '"><span>Your pick</span>' + clFlag(P, 13) + '<b>' + clE(clSurname(P.name)) + '</b>' + tag + '</div>';
}
return '<div class="cl-brm">' + head + pl + mineH + '</div>';
}
const o = clBrOpts(st, p);
const btn = (key, j) => {
if(!key) return '<div class="cl-brwait">' + (CL_BR_PREV[st] ? "Your pick in " + CL_BR_ROUNDS.find(r => r[0] === CL_BR_PREV[st])[1].toLowerCase() + " match " + (2 * p - 1 + j) + " first" : "To be decided") + '</div>';
const P = clBrP(key), on = mine === key;
return '<button class="cl-tpick' + (on ? " on" : "") + '" aria-pressed="' + on + '" onclick="clBrPick(\'' + st + '\',' + p + ',\'' + clE(key) + '\')">' + clFlag(P, 16) +
'<b>' + clE(P.name) + '</b><span class="cl-pn">' + (on ? "Your pick" : P.seed ? "Seed " + (P.seed | 0) : "") + '</span></button>';
};
return '<div class="cl-brm">' + head + btn(o[0], 0) + btn(o[1], 1) + '</div>';
}
function clBrBoardHTML(id){
CL.bb = CL.bb || {};
if(clOnce("bb:" + id, 45000)) clRpc("pl_bracket_board", { p_league: id }).then(d => { if(d && d.ok){ CL.bb[id] = d; clRedraw(); } }).catch(() => {});
const b = CL.bb[id];
if(!b || !(b.members || []).length || (!b.locked && (b.known | 0) < 32)) return "";
const M = b.members.slice();
if(b.locked) M.sort((x, y) => (y.points | 0) - (x.points | 0));
const done = M.filter(m => (m.picks | 0) >= 31).length, me = M.find(m => m.me);
const rows = M.map(m => {
const F = m.final;
const mid = (b.locked || m.me) && F ? '<span class="cl-cbpick' + (F.out ? " out" : "") + '">' + clFlag(F, 13) + clE(clSurname(F.name)) + '</span>'
: '<span class="cl-cbpick wait">' + ((m.picks | 0) ? (m.picks | 0) + " of 31" : b.locked ? "No bracket" : "Not yet") + '</span>';
return '<div class="cl-cbrow' + (m.me ? " me" : "") + '">' + clCrest(m, 24) + '<b>' + clE(m.display_name) + '</b>' + mid +
(b.locked ? '<span class="cl-cbpts">' + (m.points | 0) + '</span>' : "") + '</div>';
}).join("");
return '<div class="b4card dark cl-cboard cl-brboard"><div class="cl-cbhead"><span class="cl-kick">' + clDartsIco() + ' Fill the last 32</span><small>' +
(b.locked ? "Points so far (in Pts), each with the final pick" : done + " of " + M.length + " filled in · shown when the last 32 starts, in <b data-cl-until=\"" + b.lock + "\">" + clLeft(b.lock)[0] + "</b>") + '</small></div>' + rows +
b4Btn(b.locked || (me && (me.picks | 0)) ? "Your last 32 ›" : "Fill in the last 32 ›", "clBrGo()", "dark") + '</div>';
}
function clAdminCheck(){
if(!clOnce("adm", 600000)) return;
clRpc("pl_am_admin").then(d => { const a = !!(d && d.admin); if(a !== !!CL.admin){ CL.admin = a; clRedraw(); } }).catch(() => {});
}
function clAdminRowHTML(){
if(!CL.admin) return "";
return b4Sec("Admin") + '<button class="cl-lrow cl-adminrow" onclick="clDAdminGo()"><span class="cl-pos cl-dark">' + clDartsIco() + '</span>' +
'<span class="m"><b>Darts results</b><small>Enter the sets, confirm Wikipedia, add the next pairing</small></span><span class="chev">›</span></button>';
}
function clDAdminGo(){ clGo("dadmin", { from: clV(), sel: {}, add: { stage: "R3" }, fix: {} }); clDAdminLoad(); }
async function clDAdminLoad(){
if(CL.daBusy) return;
CL.daBusy = true;
try{ const d = await clRpc("pl_dart_admin", { p_series: "darts-wc-2027" }); if(d.ok) CL.dadmin = d; else CL.daErr = d.code === "not_admin" ? "This account isn't an admin." : "Not available right now."; }
catch(e){ CL.daErr = "Not available right now."; }
CL.daBusy = false;
if(clV().s === "dadmin") render();
}
const clDAP = key => ((CL.dadmin && CL.dadmin.field) || []).find(p => p.key === key) || { key, name: clStr(key).replace(/^dp:/, "") };
const clDAWhen = ms => { const d = new Date(ms); return CL_DAYS[d.getDay()] + " " + d.getDate() + " " + CL_MONTHS[d.getMonth()] + " " + clTime(ms); };
const CL_DA_CODES = { not_admin: "This account isn't an admin.", bad_stage: "That round isn't one of the Worlds'.", unknown_player: "That player isn't in the field.",
same_player: "A player can't play themselves.", in_the_past: "That session has already started.", has_calls: "People have called it already: void it instead.",
started: "That match has started: enter its result.", bad_score: "That isn't a finished score for this round.", not_started: "That match hasn't started yet.",
not_found: "That match isn't there any more.", bad_time: "Pick a session." };
function clDAdminPage(v){
const D = CL.dadmin;
if(!D) return b4Page({ title: "Darts results", ctx: "Admin", back: "clBack()", cls: "clpage cl-dadmin", body: CL.daErr ? '<div class="lgempty"><b>' + clE(CL.daErr) + '</b>' + b4Btn("Try again", "clDAdminLoad()", "dark") + '</div>' : '<div class="lgskel"></div>' });
const now = clNow(), F = D.fixtures || [];
const todo = F.filter(f => !f.ft && f.status !== "cancelled" && f.ko <= now), next = F.filter(f => !f.ft && f.status !== "cancelled" && f.ko > now), done = F.filter(f => f.ft || f.status === "cancelled");
const w = D.wiki_last;
const stat = '<div class="cl-dastat"><span>' + (w ? "Wikipedia read " + clDAWhen(w.at) + (w.error ? " · " + clE(w.error) : w.status && w.status !== 200 ? " · status " + (w.status | 0) : " · " + (w.rows | 0) + " results seen") : "Wikipedia not read yet") + (D.auto && D.auto.on ? " · its scores go in on their own after " + (D.auto.minutes | 0) + " min" : "") + '</span>' +
'<button class="cl-change" onclick="clDAdminLoad()">' + (CL.daBusy ? "Loading…" : "Refresh") + '</button></div>';
let h = stat;
h += b4Sec("To enter" + (todo.length ? " · " + todo.length : "")) + (todo.length ? todo.map(f => clDAResultHTML(v, f)).join("") : '<p class="cl-sum">Nothing waiting: every match that has started has its result.</p>');
h += b4Sec("Add a match") + clDAAddHTML(v);
if(next.length) h += b4Sec("Coming up · " + next.length) + next.map(f => clDARowHTML(f, '<button class="cl-change" onclick="clDAEdit(' + f.id + ')">Change</button>')).join("");
if(done.length) h += b4Sec("Done · " + done.length) + done.slice().reverse().map(f => v.fix[f.id] ? clDAResultHTML(v, f) : clDARowHTML(f, f.status === "cancelled" ? '<span class="cl-tag ghost">Void</span>' : '<button class="cl-change" onclick="clDAFix(' + f.id + ')">Correct</button>')).join("");
h += clDAChampHTML(v) + clDAFieldHTML(v);
return b4Page({ title: "Darts results", ctx: "Admin", back: "clBack()", cls: "clpage cl-dadmin", body: h });
}
function clDARowHTML(f, tail){
const A = clDAP(f.a.key), B = clDAP(f.b.key);
return '<div class="cl-darow"><span class="t">' + clE(f.stage) + ' · ' + clDAWhen(f.ko) + (f.calls ? ' · ' + f.calls + ' call' + (f.calls === 1 ? "" : "s") : "") + '</span>' +
'<span class="p">' + clFlag(A, 12) + clE(clSurname(A.name)) + (f.ft ? ' <b>' + f.ft[0] + '–' + f.ft[1] + '</b> ' : ' v ') + clE(clSurname(B.name)) + clFlag(B, 12) + '</span>' + tail + '</div>';
}
function clDAResultHTML(v, f){
const A = clDAP(f.a.key), B = clDAP(f.b.key), ft = +f.first_to || CL_FIRST_TO[f.stage] || 4, sel = v.sel[f.id] || (f.ft ? f.ft.slice() : null);
const prop = (f.proposals || []).filter(p => p.status === "proposed").sort((x, y) => y.at - x.at)[0];
const chips = (home) => { let b = ""; for(let l = 0; l < ft; l++){ const s = home ? [ft, l] : [l, ft], on = !!sel && sel[0] === s[0] && sel[1] === s[1];
b += '<button class="' + (on ? "sel" : "") + '" onclick="clDASel(' + f.id + ',' + s[0] + ',' + s[1] + ')">' + ft + '–' + l + '</button>'; } return b; };
const cols = ft <= 5 ? ft : Math.ceil(ft / 2);
return '<div class="b4card dark cl-dares"><div class="cl-dahead"><span>' + clE(CL_STAGE[f.stage] || f.stage) + ' · ' + clDAWhen(f.ko) + ' · first to ' + ft + '</span>' + (f.calls ? '<small>' + f.calls + ' calls</small>' : "") + '</div>' +
(prop ? '<div class="cl-daconf"><span><small>' + clE(prop.source) + ' says</small><b>' + clE(clSurname(A.name)) + ' ' + prop.a + '–' + prop.b + ' ' + clE(clSurname(B.name)) + '</b></span>' +
'<button class="b4btn gold" onclick="clDASave(' + f.id + ',' + prop.a + ',' + prop.b + ',\'' + clE(prop.source) + ', confirmed\')">Confirm</button></div>' : "") +
'<div class="cl-drow"><span class="cl-dwho">' + clFlag(A, 13) + '<b>' + clE(clSurname(A.name)) + ' wins</b></span><div class="cl-dsets" style="grid-template-columns:repeat(' + cols + ',1fr)">' + chips(true) + '</div></div>' +
'<div class="cl-drow"><span class="cl-dwho">' + clFlag(B, 13) + '<b>' + clE(clSurname(B.name)) + ' wins</b></span><div class="cl-dsets" style="grid-template-columns:repeat(' + cols + ',1fr)">' + chips(false) + '</div></div>' +
'<div class="cl-two">' + b4Btn(sel ? "Save " + sel[0] + "–" + sel[1] : "Tap the sets", sel ? "clDASave(" + f.id + "," + sel[0] + "," + sel[1] + ",'admin')" : "", sel ? "" : "dark") +
'<button class="b4btn quiet" onclick="clDAVoid(' + f.id + ')">Void</button></div></div>';
}
function clDASel(id, a, b){ audio(); const v = clV(); v.sel[id] = [a, b]; render(); }
function clDAFix(id){ audio(); const v = clV(); v.fix[id] = 1; render(); }
async function clDASave(id, a, b, src){
audio();
if(CL.daSaving) return;
CL.daSaving = true;
try{
const d = await clRpc("pl_dart_set_result", { p_fixture: +id, p_sets_a: +a, p_sets_b: +b, p_source: clStr(src || "admin") });
if(d.ok){ try{ buzz(18); }catch(e){} toast("Saved " + a + "–" + b + ". Scored."); const v = clV(); delete v.sel[id]; delete v.fix[id]; }
else toast(CL_DA_CODES[d.code] || "Couldn't save that.", true);
}catch(e){ toast("Couldn't save that. Check the connection.", true); }
CL.daSaving = false;
CL.cards = null; CL.at = 0;
await clDAdminLoad();
}
function clDAVoid(id){
audio();
const f = ((CL.dadmin && CL.dadmin.fixtures) || []).find(x => x.id === +id);
const wo = f ? [f.a, f.b].map(P => '<button class="bigbtn" onclick="clDAWalkover(' + (+id) + ',\'' + clE(P.key) + '\')">' + clE(clSurname(clDAP(P.key).name)) + ' goes through</button>').join("") : "";
sheet('<h2>A walkover?</h2><p class="pgsheetp">Nobody scores on this match either way. A walkover puts the other player through to the next round; ' +
'void it only if the match is gone altogether. A wrong score is corrected with the sets instead.</p>' + wo +
'<button class="acnot" onclick="clDAVoidGo(' + (+id) + ')">Void, nobody through</button><button class="acnot" onclick="closeSheet()">Keep it</button>');
}
async function clDAWalkover(id, key){
closeSheet();
try{ const d = await clRpc("pl_dart_walkover", { p_fixture: +id, p_winner: key }); toast(d.ok ? "Walkover: " + clSurname(clDAP(key).name) + " goes through." : CL_DA_CODES[d.code] || "Couldn't do that.", !d.ok); }
catch(e){ toast("Couldn't do that.", true); }
CL.cards = null; CL.at = 0;
await clDAdminLoad();
}
async function clDAVoidGo(id){
closeSheet();
try{ const d = await clRpc("pl_dart_void", { p_fixture: +id }); toast(d.ok ? "Void." : CL_DA_CODES[d.code] || "Couldn't void it.", !d.ok); }catch(e){ toast("Couldn't void it.", true); }
await clDAdminLoad();
}
function clDAAddHTML(v){
const D = CL.dadmin, a = v.add, now = clNow();
const st = '<div class="cl-dastages">' + CL_STAGES.map(s => '<button class="' + (a.stage === s ? "on" : "") + '" onclick="clDASet(\'stage\',\'' + s + '\')">' + clE(CL_STAGE[s]) + '</button>').join("") + '</div>';
const pairs = (D.wiki_pairs || []).filter(p => p.stage === a.stage);
const wp = pairs.length ? '<div class="cl-dapairs"><small>From Wikipedia</small>' + pairs.map(p => '<button onclick="clDAPair(\'' + clE(p.a) + '\',\'' + clE(p.b) + '\')">' +
clE(clSurname(clDAP(p.a).name)) + ' v ' + clE(clSurname(clDAP(p.b).name)) + '</button>').join("") + '</div>' : "";
const ses = (D.sessions || []).filter(s => s.at > now && (s.stages || []).includes(a.stage));
const sess = '<div class="cl-dasess">' + (ses.length ? ses.map(s => '<button class="' + (a.at === s.at ? "on" : "") + '" onclick="clDASet(\'at\',' + s.at + ')"><b>' + clDAWhen(s.at) + '</b><small>' + clE(s.label || "") + '</small></button>').join("")
: '<span class="cl-sum">No session left for this round.</span>') + '</div>';
const pl = side => {
const k = a[side];
if(k){ const P = clDAP(k); return '<div class="cl-dapl on">' + clFlag(P, 14) + '<b>' + clE(P.name) + '</b><button class="cl-change" onclick="clDAClear(\'' + side + '\')">Change</button></div>'; }
return '<div class="cl-dapl"><input id="clda' + side + '" class="cl-input" type="search" autocomplete="off" placeholder="Player ' + side.toUpperCase() + '" value="' + clE(a[side + "q"] || "") + '" oninput="clDAFind(\'' + side + '\',this.value)">' +
'<div id="cldah' + side + '" class="cl-dahits">' + clDAHits(side, a[side + "q"]) + '</div></div>';
};
const ok = a.a && a.b && a.at;
return '<div class="b4card dark cl-daadd">' + (a.id ? '<div class="cl-dahead"><span>Changing match ' + a.id + '</span><button class="cl-change" onclick="clDASet(\'id\',null)">New instead</button></div>' : "") +
st + wp + pl("a") + pl("b") + sess +
b4Btn(ok ? (a.id ? "Change the match" : "Add " + clSurname(clDAP(a.a).name) + " v " + clSurname(clDAP(a.b).name)) : "Pick two players and a session", ok ? "clDAAdd()" : "", ok ? "" : "dark") + '</div>';
}
function clDAHits(side, q){
const s = clNorm(q);
if(s.length < 2) return "";
const other = clV().add[side === "a" ? "b" : "a"];
return ((CL.dadmin && CL.dadmin.field) || []).filter(P => P.key !== other && (clNorm(P.name).includes(s))).slice(0, 6).map(P =>
'<button class="cl-tpick' + (P.out ? " out" : "") + '" onclick="clDAPick(\'' + side + '\',\'' + clE(P.key) + '\')">' + clFlag(P, 14) + '<b>' + clE(P.name) + '</b><span class="cl-pn">' + (P.out ? "Out" : P.seed ? "Seed " + P.seed : "") + '</span></button>').join("") ||
'<p class="cl-sum">Nobody by that name.</p>';
}
function clDAFind(side, q){ const a = clV().add; a[side + "q"] = q; const el = document.getElementById("cldah" + side); if(el) el.innerHTML = clDAHits(side, q); }
function clDAPick(side, key){ audio(); const a = clV().add; a[side] = key; a[side + "q"] = ""; render(); }
function clDAClear(side){ audio(); const a = clV().add; a[side] = null; render(); }
function clDASet(k, x){ audio(); const a = clV().add; a[k] = x; if(k === "stage") a.at = null; render(); }
function clDAPair(x, y){ audio(); const a = clV().add; a.a = x; a.b = y; render(); }
function clDAEdit(id){
audio();
const f = ((CL.dadmin && CL.dadmin.fixtures) || []).find(x => x.id === id); if(!f) return;
const v = clV(); v.add = { id: f.id, stage: f.stage, a: f.a.key, b: f.b.key, at: f.ko };
render();
try{ const el = document.querySelector(".cl-daadd"); if(el) el.scrollIntoView({ block: "start" }); }catch(e){}
}
async function clDAAdd(){
audio();
const v = clV(), a = v.add;
if(!a.a || !a.b || !a.at || CL.daSaving) return;
CL.daSaving = true;
try{
const d = await clRpc("pl_dart_add_fixture", { p_stage: a.stage, p_a: a.a, p_b: a.b, p_at: +a.at, p_fixture: a.id || null, p_series: "darts-wc-2027" });
if(d.ok){ toast((a.id ? "Changed: " : "Added: ") + clSurname(clDAP(a.a).name) + " v " + clSurname(clDAP(a.b).name)); v.add = { stage: a.stage, at: a.at }; }
else toast(CL_DA_CODES[d.code] || "Couldn't add it.", true);
}catch(e){ toast("Couldn't add it. Check the connection.", true); }
CL.daSaving = false; CL.cards = null; CL.at = 0;
await clDAdminLoad();
}
function clDAChampHTML(v){
const c = CL.dadmin.champion;
if(!c) return "";
const W = c.winner ? clDAP(c.winner) : null, R = c.runner ? clDAP(c.runner) : null;
return b4Sec("The champion") + '<div class="b4card dark cl-dachamp"><p class="cl-when">' + (c.picks | 0) + ' picks · ' + (c.lock > clNow() ? "picks close " : "closed ") + clDAWhen(c.lock) + '</p>' +
(W ? '<p class="cl-when">Winner <b>' + clE(W.name) + '</b>' + (R ? ', runner-up <b>' + clE(R.name) + '</b>' : "") + '. Scored.</p>'
: '<p class="cl-sum">The final\'s result sets it. By hand only if that goes wrong: in the SQL editor, <code>select pl_dart_set_champion(\'darts-wc-2027\', winner, runner)</code>.</p>') + '</div>';
}
function clDAFieldHTML(v){
const F = CL.dadmin.field || [], out = F.filter(P => P.out).length, s = clNorm(v.fq);
return b4Sec("The field · " + (F.length - out) + " still in") + '<input id="cldafq" class="cl-input" type="search" autocomplete="off" placeholder="Find a player to mark out or back in" value="' + clE(v.fq || "") + '" oninput="clDAFieldFind(this.value)">' +
'<div id="cldafl" class="cl-champlist">' + clDAFieldList(s) + '</div>';
}
function clDAFieldList(s){
if(s.length < 2) return "";
return ((CL.dadmin && CL.dadmin.field) || []).filter(P => clNorm(P.name).includes(s)).slice(0, 8).map(P => '<div class="cl-tpick' + (P.out ? " out" : "") + '">' + clFlag(P, 14) + '<b>' + clE(P.name) + '</b>' +
'<button class="cl-change" onclick="clDAOut(\'' + clE(P.key) + '\',' + !P.out + ')">' + (P.out ? "Back in" : "Mark out") + '</button></div>').join("");
}
function clDAFieldFind(q){ clV().fq = q; const el = document.getElementById("cldafl"); if(el) el.innerHTML = clDAFieldList(clNorm(q)); }
async function clDAOut(key, out){
audio();
try{ const d = await clRpc("pl_dart_player_out", { p_key: key, p_out: !!out }); toast(d.ok ? (out ? "Marked out." : "Back in.") : "Couldn't change that.", !d.ok); }catch(e){ toast("Couldn't change that.", true); }
await clDAdminLoad();
}

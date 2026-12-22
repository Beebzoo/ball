const QZ_KEY = "ball4-pl-quiz", QZ_CAP = 300, QZ_N = 6, QZ_SECS = 30, QZ_NAME = "Round quiz";
const QZ_SLOTS = ["easy", "normal", "normal", "normal", "hard", "hard"];
const QZ_NEAR = { easy: ["normal"], normal: ["easy", "hard"], hard: ["extreme", "normal"] };
const QZ_TIER = { easy: "Easy", normal: "Normal", hard: "Hard", extreme: "Hard" };
const QZ_DECK = { "fb.DED": "eredivisie", "fb.PL": "premier", "fb.CL": "ucl", "fb.PD": "laliga", "fb.SA": "seriea", "fb.BL1": "bundesliga",
"fb.FL1": "ligue1", "fb.NL2": "eerste", "fb.BE1": "belgian", "fb.ELC": "championship", "fb.PPL": "primeira", "fb.SPL": "scotland",
"fb.TSL": "superlig", "fb.EL": "uel", "fb.ECL": "uecl", "fb.SSL": "swiss", "fb.AUT": "austria", "fb.DEN": "denmark" };
const QZ_ALIAS = { manunited: "manchester-united", mancity: "manchester-city", leeds: "leeds-united", coventry: "coventry-city",
bayern: "bayern-munchen", dortmund: "borussia-dortmund", leverkusen: "bayer-leverkusen", fsvmainz05: "mainz-05", sparta: "sparta-rotterdam",
deportivo: "deportivo-la-coruna", heartofmidlothian: "hearts", sttruiden: "sint-truidense", skbeveren: "beveren",
unionstgilloise: "union-saint-gilloise", clubbruggekv: "club-brugge" };
const QZ_WORDS = /\b(bet|bets|betting|bookmakers?|bookies?|gambl\w*|tip|tips|odds|stake|stakes|banker|punt|punter|accumulator|wager\w*)\b/i;
var QZ = { names: null, words: null, decks: {}, offers: {}, board: {}, watch: null, live: false };
function qzRank(s){
let h = 2166136261;
for(let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
return seeded(h)();
}
const qzRanked = (seed, list, id) => list.map(x => [qzRank(seed + "|" + id(x)), id(x), x]).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1)).map(x => x[2]);
function qzNames(list){
const o = {};
(list || []).forEach(c => [c.s, c.n, c.t].forEach(x => { const k = clubNorm(x); if(k) o[k] = c; }));
return o;
}
function qzClubOf(names, t, short){
for(const x of [t && t.name, short]){
const k = clubNorm(x), c = names[k] || names[clubNorm(QZ_ALIAS[k])];
if(k && c) return c;
}
return null;
}
const qzShort = t => ((typeof CL !== "undefined" && CL.teams) || {})[t && t.key] || {};
function qzOrder(seed, names, fixtures){
const pairs = {};
(fixtures || []).forEach(f => {
const P = [f.home, f.away].map(t => { const c = qzClubOf(names, t, qzShort(t).n); return c && (c.hp + c.en) > 0 ? { c, team: t } : null; }).filter(Boolean);
if(P.length) pairs[P.map(x => x.c.s).sort().join("+")] = P;
});
const first = [], then = [];
qzRanked(seed, Object.keys(pairs), x => x).forEach(id => {
const P = qzRanked(seed, pairs[id], x => x.c.s);
first.push(P[0]); if(P[1]) then.push(P[1]);
});
const seen = {};
return first.concat(then).filter(x => seen[x.c.s] ? false : (seen[x.c.s] = true));
}
function qzOk(r){
return !!r && !!r.q && !!r.a && Array.isArray(r.o) && r.o.length === 4 && r.k >= 0 && r.k < 4 && r.o[r.k] === r.a && new Set(r.o).size === 4 &&
!QZ_WORDS.test([r.q, r.a, r.sub].concat(r.o).join(" "));
}
function qzPick(seed, clubs, comps){
const six = QZ_SLOTS.map(() => null), asked = new Set(), said = new Set(), used = new Set();
const take = (i, src, tier) => {
for(const r of qzRanked(seed + ":" + src.deck + ":" + tier, ((src.mc || {})[tier] || []).filter(qzOk), x => x.id || x.q)){
if(asked.has(r.id) || asked.has(clubNorm(r.q)) || said.has(clubNorm(r.a))) continue;
if((src.names || []).some(n => clubNorm(r.a).includes(n))) continue;
asked.add(r.id); asked.add(clubNorm(r.q)); said.add(clubNorm(r.a)); used.add(src.deck);
six[i] = Object.assign({ tier, from: src.from, team: src.team || null, comp: src.comp || null, deck: src.deck }, r);
return true;
}
return false;
};
const fill = (srcs, tiersOf) => six.forEach((x, i) => {
if(x) return;
for(const tier of tiersOf(QZ_SLOTS[i])) for(const s of srcs()) if(take(i, s, tier)) return;
});
const fresh = () => clubs.filter(c => !used.has(c.deck));
fill(fresh, t => [t]);
if(six.every(Boolean)) return six;
if(!comps) return null;
fill(() => comps, t => [t]);
fill(() => clubs, t => [t]);
fill(() => clubs.concat(comps), t => QZ_NEAR[t]);
return six.every(Boolean) ? six : null;
}
function qzComps(fixtures){
const n = {};
(fixtures || []).forEach(f => { if(QZ_DECK[f.comp]) n[f.comp] = (n[f.comp] || 0) + 1; });
return Object.keys(n).sort((a, b) => n[b] - n[a] || (a < b ? -1 : 1));
}
const qzWordsOf = v => String(v || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function qzWordList(list){
const out = [];
(list || []).forEach(c => [c.n, c.t, String(c.s || "").replace(/-/g, " ")].forEach(n => { const w = qzWordsOf(n); if(w.length >= 2 && !out.some(x => x.c === c && x.w === " " + w + " ")) out.push({ c, w: " " + w + " " }); }));
return out.sort((a, b) => b.w.length - a.w.length || (a.w < b.w ? -1 : 1));
}
function qzOwn(words, q, src){
const t = " " + qzWordsOf(q) + " ";
if(src && (words || []).some(x => x.c.s === src.s && t.includes(x.w))) return src;
let best = null, at = Infinity;
(words || []).forEach(x => { const i = t.indexOf(x.w); if(i >= 0 && i < at){ at = i; best = x.c; } });
return best || src;
}
function qzTeamFor(names, club, fixtures){
for(const f of fixtures || []) for(const t of [f.home, f.away]) if(t && qzClubOf(names, t, qzShort(t).n) === club) return t;
const T = (typeof CL !== "undefined" && CL.teams) || {};
for(const key of Object.keys(T).sort()) if(T[key] && qzClubOf(names, { name: T[key].n }, T[key].n) === club) return { key, name: T[key].n };
return null;
}
function qzLabel(six, names, words, fixtures){
const bySlug = {};
Object.values(names || {}).forEach(c => { bySlug[c.s] = c; });
return six.map(r => {
if(!r || !r.team || !/^club-/.test(r.deck || "")) return r;
const src = bySlug[r.deck.slice(5)], own = (r.club && bySlug[r.club]) || qzOwn(words, r.q, src);
if(!own || !src || own.s === src.s) return r;
if([own.n, own.t].some(n => n && clubNorm(r.a).includes(clubNorm(n)))) return r;
return Object.assign({}, r, { from: own.n, team: qzTeamFor(names, own, fixtures), dealt: src.n });
});
}
const qzAll = () => { try{ return JSON.parse(localStorage.getItem(QZ_KEY)) || {}; }catch(e){ return {}; } };
function qzPut(id, e){
const a = qzAll();
a[id] = e;
const ks = Object.keys(a).sort((x, y) => x - y);
ks.slice(0, Math.max(0, ks.length - QZ_CAP)).forEach(k => { delete a[k]; });
try{ localStorage.setItem(QZ_KEY, JSON.stringify(a)); }catch(e2){}
}
const qzMine = id => qzAll()[id] || null;
const qzDone = e => !!e && !!e.d;
const qzMarks = e => String((e && e.s) || "");
const qzScore = e => qzMarks(e).replace(/[^1]/g, "").length;
const qzJSON = f => fetch(f).then(r => r.ok ? r.json() : null).catch(() => null);
function qzDeck(id){
if(QZ.decks[id]) return Promise.resolve(QZ.decks[id]);
return qzJSON("assets/q/" + id + ".json").then(b => {
if(!b) return null;
return (QZ.decks[id] = bankDecks(b).mc);
});
}
const qzSeed = k => clStr(k.card.series) + ":" + clStr(k.card.season) + ":" + clStr(k.card.seq);
const qzCompName = id => { const C = (typeof CL_COMPS !== "undefined" ? CL_COMPS : []).find(x => x.id === id); return C ? C.name : ""; };
async function qzBuild(k){
if(!Object.keys(CL.teams || {}).length) return undefined;
if(!QZ.names){
const j = await qzJSON("assets/q/clubs.json");
if(!j || !Array.isArray(j.clubs)) return undefined;
QZ.names = qzNames(j.clubs);
QZ.words = qzWordList(j.clubs);
}
const seed = qzSeed(k), F = k.fixtures || [], order = qzOrder(seed, QZ.names, F), clubs = [];
let six = null;
for(let n = 0; n < order.length && !six; ){
const more = order.slice(n, n += QZ_N), got = await Promise.all(more.map(x => qzDeck("club-" + x.c.s)));
if(got.some(d => !d)) return undefined;
more.forEach((x, i) => clubs.push({ from: x.c.n, team: x.team, deck: "club-" + x.c.s, mc: got[i], names: [clubNorm(x.c.n), clubNorm(x.c.t)] }));
six = qzPick(seed, clubs, null);
}
if(!six){
const ids = qzComps(F), got = await Promise.all(ids.map(c => qzDeck(QZ_DECK[c])));
if(got.some(d => !d)) return undefined;
six = qzPick(seed, clubs, ids.map((c, i) => ({ from: qzCompName(c), comp: c, deck: QZ_DECK[c], mc: got[i] })));
}
return six ? { six: qzLabel(six, QZ.names, QZ.words, F), say: qzSay(six, k) } : null;
}
function qzSay(six, k){
const week = (k.fixtures || []).every(f => [5, 6, 0, 1].includes(new Date(f.ko).getDay())) ? "this weekend's" : "this round's";
const clubs = six.filter(x => x.team).length;
if(clubs === QZ_N) return QZ_N + " questions on " + week + " clubs";
const comps = qzComps(k.fixtures);
if(!clubs && comps.length === 1 && qzCompName(comps[0])) return QZ_N + " questions on " + qzCompName(comps[0]);
return QZ_N + " questions on " + week + " football";
}
function clQzOffer(id){
const k = CL.card[id];
if(!k || !CL.teams) return null;
const key = qzSeed(k);
if(!(key in QZ.offers) && clOnce("qz:" + key, 60000)) qzMake(k, key);
return QZ.offers[key] || null;
}
async function qzMake(k, key){
let o;
try{ o = await qzBuild(k); }catch(e){ o = undefined; }
if(o === undefined) return null;
QZ.offers[key] = o;
clStripSave();
clRedraw();
return o;
}
function clQzCard(id){
const k = CL.card[id];
if(!k) return "";
const e = qzMine(id);
if(qzDone(e)) return clQzPlayed(id, e);
if(!clF(id).some(clOpen)) return "";
const o = clQzOffer(id);
if(!o) return "";
const left = QZ_N - qzMarks(e).length, going = !!e && (left < QZ_N || e.qd);
return '<button class="cl-qz" onclick="clQzOpen(' + id + ')"><span class="cl-qzi">' + ico("ball") + '</span>' +
'<span class="m"><small class="cl-kick">' + QZ_NAME + '</small><b>' + clE(going ? "Carry on: " + left + (left === 1 ? " question" : " questions") + " left" : o.say) + '</b>' +
'<small>The same six for everyone in your league, 30 seconds each.</small></span><span class="chev">›</span></button>';
}
function clQzPlayed(id, e){
return '<button class="cl-qz done" onclick="clQzOpen(' + id + ')"><span class="cl-qzn" aria-hidden="true"><b>' + qzScore(e) + '</b><small>of ' + QZ_N + '</small></span>' +
'<span class="m"><small class="cl-kick">' + QZ_NAME + '</small><b>' + clE(qzLine(qzScore(e))) + '</b>' + clQzPips(e) + '</span><span class="chev">›</span></button>';
}
function clQzStrip(c){
if(!c) return null;
const e = qzMine(c.card);
if(qzDone(e)) return { id: c.card, n: qzScore(e) };
const o = c.open > 0 ? clQzOffer(c.card) : null;
return o ? { id: c.card, say: o.say } : null;
}
function clQzPips(e, on){
const m = qzMarks(e), right = qzScore(e);
return '<span class="cl-qzp qpips" role="img" aria-label="' + right + ' right of ' + m.length + ' answered">' +
QZ_SLOTS.map((x, i) => '<i class="' + (m[i] === "1" ? "hit" : m[i] === "0" ? "miss" : i === on ? "cur" : "") + '"></i>').join("") + '</span>';
}
async function clQzOpen(id){
audio();
const from = clV();
if(!CL.card[id]) await clLoadCard(id, true);
const k = CL.card[id];
if(!k) return;
if(!qzDone(qzMine(id))){
const key = qzSeed(k);
if(!(key in QZ.offers)) await qzMake(k, key);
if(!QZ.offers[key]) return;
}
clGo("quiz", { card: id, from: from.s === "home" ? null : from });
}
function clQzPage(v){
const id = v.card, k = CL.card[id], e = qzMine(id);
const ctx = k ? clStr(k.card.label) + " · " + clSeriesName(k.card.series, k.card.series_name) : "";
const page = (body, rules, live) => b4Page({ title: QZ_NAME, ctx, back: live ? "clQzAskLeave()" : "clBack()", leave: live ? "clQzAskLeave()" : null,
cls: "clpage cl-qzpage qscreen", rules, body });
if(!k) return page('<div class="lgskel"></div>');
if(qzDone(e) && !v.shown) return page(clQzResult(id, k, e));
const o = QZ.offers[qzSeed(k)];
if(!o) return page('<div class="lgskel"></div>');
const i = v.shown ? v.shown.i : qzMarks(e).length;
if(!i && !v.shown && !v.go && !(e && e.qd)) return page(clQzStart(o), ["mdquiz", "start"]);
if(!v.shown) qzClockOn(id, i);
return page(clQzQuestion(o.six[i], i, v.shown, e), null, true);
}
function clQzStart(o){
return b4Q(clE(o.say), "The same six for everyone in your league, and their scores show at the end. 30 seconds a question, one go, and an answer can't be taken back.") +
goOn(b4Btn("Play " + ico("play"), "clQzGo()", "gold"));
}
function clQzGo(){
const v = clV();
if(v.s !== "quiz") return;
audio();
v.go = true;
render();
try{ window.scrollTo(0, 0); }catch(e){}
}
function clQzClockHTML(shown){
if(shown){
const l = Math.max(0, +shown.left || 0);
return '<div class="clock cl-qzclock stop"><div class="bar"><i style="width:' + Math.round(100 * l / QZ_SECS) + '%"></i></div><div class="digits">' + l.toFixed(1) + '</div></div>';
}
const l = Math.max(0, Math.min(QZ_SECS, typeof T !== "undefined" && T.key && /^qz:/.test(T.key) ? (T.deadline - performance.now()) / 1000 : QZ_SECS));
return '<div class="clock cl-qzclock' + (l <= 3.05 ? " hot" : "") + '" id="clock" role="timer" aria-label="' + Math.ceil(l) + ' seconds"><div class="bar"><i style="width:' + Math.round(100 * l / QZ_SECS) + '%"></i></div><div class="digits">' + l.toFixed(1) + '</div></div>';
}
function clQzQuestion(Q, i, shown, e){
const opts = Q.o.map((x, j) => '<button class="h2opt' + (!shown ? "" : j === Q.k ? " right" : j === shown.o ? " wrong" : " dim") + '"' +
(shown ? " disabled" : ' onclick="clQzPick(' + j + ')"') + '><span class="k">' + "ABCD"[j] + '</span><span class="t">' + clE(x) + '</span></button>').join("");
const mark = Q.team ? clPatch(Q.team, 22) : Q.comp ? clBadge(Q.comp, 22) : "";
const fresh = QZ.drawn !== Q.id; QZ.drawn = Q.id;
const said = !shown ? "" : shown.o === Q.k ? "Right." : shown.o < 0 ? "Out of time." : "Unlucky.";
return '<div class="cl-qzh">' + clQzPips(e, i) + '<small>Question ' + (i + 1) + ' of ' + QZ_N + '</small></div>' + clQzClockHTML(shown) +
'<div class="qcard cl-qzq' + (fresh ? " in" : "") + '"><div class="cl-qzfrom">' + mark + '<span>' + clE(Q.from) + '</span><small>' + clE(QZ_TIER[Q.tier] || "") + '</small></div><p class="qtext cl-qzt">' + clE(Q.q) + '</p><div class="h2mc">' + opts + '</div>' +
(shown ? '<p class="cl-qzsay"><b' + (shown.o === Q.k ? ' class="ok"' : "") + '>' + said + '</b>' + (Q.sub ? " " + clE(Q.sub) : "") + '</p>' : "") + '</div>' +
(shown ? clQzReportHTML(Q) + goOn(b4Btn(i < QZ_N - 1 ? "Next question ›" : "See your score ›", "clQzNext()")) : "");
}
const qzTKey = (id, i) => "qz:" + id + ":" + i;
function qzClockOn(id, i){
if(typeof startTimer !== "function" || typeof T === "undefined") return;
const key = qzTKey(id, i);
if(T.key === key) return;
const e = qzMine(id) || { s: "", t: Date.now() };
if(qzDone(e) || qzMarks(e).length !== i) return;
if(e.qi !== i || !e.qd){ e.qi = i; e.qd = Date.now() + QZ_SECS * 1000; if(!e.t) e.t = Date.now(); qzPut(id, e); }
const left = Math.min(QZ_SECS * 1000, e.qd - Date.now());
if(left <= 0){ setTimeout(() => clQzTimeUp(id, i), 0); return; }
startTimer(QZ_SECS, () => clQzTimeUp(id, i), key);
T.deadline = performance.now() + left;
qzWatch(id, i);
}
function qzWatch(id, i){
clearInterval(QZ.watch);
const key = qzTKey(id, i);
let last = performance.now(), held = false;
QZ.watch = setInterval(() => {
const now = performance.now();
if(typeof T === "undefined" || T.key !== key){ clearInterval(QZ.watch); QZ.watch = null; return; }
let open = false;
try{ const o = document.getElementById("overlay"); open = !!(o && o.classList && o.classList.contains("show")); }catch(x){}
if(open){ T.deadline += now - last; held = true; }
else if(held){
held = false;
const e = qzMine(id);
if(e && !qzDone(e) && e.qi === i){ e.qd = Date.now() + Math.max(0, T.deadline - now); qzPut(id, e); }
}
last = now;
}, 200);
}
function clQzTimeUp(id, i){
const v = clV();
if(v.s !== "quiz" || v.card !== id || v.shown || qzMarks(qzMine(id)).length !== i){ if(typeof T !== "undefined" && T.key === qzTKey(id, i)) stopTimer(); return; }
clQzPick(-1);
}
function clQzAskLeave(){
audio();
const v = clV(), live = v.s === "quiz" && !v.shown && typeof T !== "undefined" && /^qz:/.test(T.key || "");
sheet('<h2>Leave the round quiz?</h2><p>' + (live ? "Your answers so far are kept. The clock on this question keeps running while you’re away."
: "Your answers so far are kept, and you carry on with the next question when you come back.") + '</p>' +
'<button class="b4btn gold" onclick="closeSheet()">Keep going</button><button class="b4btn quiet" onclick="clQzLeave()">Leave</button>');
}
function clQzLeave(){
audio();
const v = clV(), id = v.card;
if(typeof T !== "undefined" && T.key && T.key.indexOf("qz:" + id + ":") === 0){
const e = qzMine(id);
if(e && !qzDone(e) && e.qd){ e.qd = Date.now() + Math.max(0, T.deadline - performance.now()); qzPut(id, e); }
stopTimer();
}
clearInterval(QZ.watch); QZ.watch = null;
closeSheet();
clBack();
}
function clQzPick(j){
const v = clV(), id = v.card, k = CL.card[id], o = k && QZ.offers[qzSeed(k)], e = qzMine(id) || { s: "", t: Date.now() };
if(v.s !== "quiz" || v.shown || !o || qzDone(e)) return;
const i = qzMarks(e).length, Q = o.six[i];
if(!Q) return;
audio();
const live = typeof T !== "undefined" && T.key === qzTKey(id, i);
const left = j < 0 ? 0 : live ? Math.max(0, (T.deadline - performance.now()) / 1000) : e.qd ? Math.max(0, (e.qd - Date.now()) / 1000) : QZ_SECS;
if(live) stopTimer();
clearInterval(QZ.watch); QZ.watch = null;
const right = j === Q.k;
e.s = qzMarks(e) + (right ? "1" : "0");
delete e.qi; delete e.qd;
let x = 0;
try{ x = progAnswer({ ok: right, tier: Q.tier, topic: (typeof topicKey === "function" && topicKey(Q.deck)) || "general" }) | 0; }catch(err){}
e.x = (e.x | 0) + x;
try{ progSave(progLoad()); }catch(err){}
if(e.s.length >= QZ_N) e.d = Date.now();
qzPut(id, e);
v.shown = { i, o: j, left };
try{ if(right) fb.correct(); else if(j >= 0) fb.wrong(); }catch(err){}
try{ a11ySay(right ? "Right." : j < 0 ? "Out of time." : "Unlucky."); }catch(err){}
if(qzDone(e)){
clStripSave();
try{ playLog({ id: "mdq-" + id, game: "mdquiz", xp: e.x | 0, score: qzScore(e), of: QZ_N, label: QZ_NAME + " · " + clStr(k.card.label) }); }catch(err){}
qzReport(id, e);
}
render();
}
function clQzNext(){
audio();
const v = clV();
v.shown = null;
render();
try{ window.scrollTo(0, 0); }catch(e){}
}
function clQzReportHTML(Q){
const key = qKey({ q: Q.q });
return '<div class="qrep">' + (qrepDone(key) ? '<span>Reported. Thanks, every report gets read.</span>' : '<button onclick="clQzReport()">Something wrong with this question?</button>') + '</div>';
}
function clQzReport(){
const v = clV(), k = CL.card[v.card], o = k && QZ.offers[qzSeed(k)], Q = o && v.shown && o.six[v.shown.i];
if(!Q) return;
QREP_NOW = { k: qKey({ q: Q.q }), q: Q.q, a: Q.a, deck: Q.deck, tier: Q.tier };
qrepSheet();
}
function qzReport(id, e){
try{
if(!QZ.live || !qzDone(e) || e.r || Date.now() - (+e.d || 0) > 7 * 864e5) return false;
if(typeof qtSends !== "function" || !qtSends()) return false;
if(typeof OUTBOX_RPC === "undefined" || !OUTBOX_RPC.roundquiz || typeof outboxPush !== "function") return false;
const k = CL.card[id], L = CL.leagues;
if(k && Array.isArray(L) && !L.some(l => l.series === k.card.series)) return false;
const queued = outboxLoad().some(x => x && x.id === "rq:" + id);
if(!queued && !outboxPush("roundquiz", { card: id, marks: qzMarks(e), at: +e.d || Date.now() }, "rq:" + id)) return false;
e.r = 1; qzPut(id, e);
return true;
}catch(err){ return false; }
}
const qzWaiting = id => { try{ return outboxLoad().some(x => x && x.id === "rq:" + id); }catch(e){ return false; } };
const qzNoFn = e => !!e && (e.code === "PGRST202" || e.status === 404 || /could not find the function/i.test(clStr(e.message)));
async function qzBoardLoad(id){
const B = QZ.board[id] || (QZ.board[id] = {});
if(B.busy) return;
B.busy = true;
try{
const d = await clRpc("rq_table", { p_card: id });
if(d && d.ok){ B.d = d; B.err = null; QZ.live = true; qzReport(id, qzMine(id)); }
else B.err = d && d.code === "slow_down" ? "slow" : "off";
}catch(e){ B.err = qzNoFn(e) ? "soon" : "off"; }
B.at = Date.now(); B.busy = false;
clRedraw();
}
try{ document.addEventListener("ball:roundquiz", ev => { const id = ev && ev.detail && ev.detail.card; Object.keys(QZ.board).forEach(k => { if(!id || +k === +id) QZ.board[k].at = 0; }); clRedraw(); }); }catch(e){}
function clQzBoardHTML(id, k){
const B = QZ.board[id];
if(!B || (!B.busy && Date.now() - (B.at || 0) > 60000)) qzBoardLoad(id);
const linked = (() => { try{ return !!acct().linked; }catch(x){ return false; } })();
const d = B && B.d;
if(!d) return "";
const L = Array.isArray(d.leagues) ? d.leagues : [];
if(!L.length) return "";
const onIt = L.some(lg => Array.isArray(lg.rows) && lg.rows.some(r => r && r.me));
const wait = !onIt && qzWaiting(id) ? '<p class="cl-qzline">Your score is on its way: it shows on the table once the phone is online.</p>' : "";
return L.map(lg => {
const rows = (Array.isArray(lg.rows) ? lg.rows : []).slice().sort((a, b) => (+a.ord || 0) - (+b.ord || 0));
const tied = {}; rows.forEach(r => { tied[r.pos] = (tied[r.pos] || 0) + 1; });
const zone = clTZone(rows.map(r => ({ pos: +r.pos })));
const R = rows.map(r => ({ pos: +r.pos, tie: tied[r.pos] > 1, crest: clCrest(r, 32), name: clE(r.display_name), me: !!r.me, zone: zone({ pos: +r.pos }),
vals: { score: '<b>' + (+r.score || 0) + '</b><small>/' + (+r.of || QZ_N) + '</small>', marks: clQzPips({ s: clStr(r.marks) }) } }));
const played = rows.length, members = +lg.members || played, guests = +lg.guests || 0;
const top = rows.filter(r => +r.pos === 1), meRow = rows.find(r => r.me);
const say = !played ? "Nobody in " + clE(lg.name) + " has played this round yet."
: meRow && top.length === 1 && top[0].me ? "You lead " + clE(lg.name) + " this round."
: meRow && +meRow.pos === 1 ? "You share the lead in " + clE(lg.name) + "."
: meRow ? "You're " + ordinal(+meRow.pos) + " of " + played + " in " + clE(lg.name) + " so far."
: linked ? "" : "You're here as a guest: sign in and your score counts on the table too.";
const left = Math.max(0, members - played);
const foot = [played + " of " + members + " played" + (left ? ", " + left + " still to go" : ""),
guests ? guests + " guest" + (guests === 1 ? " isn't" : "s aren't") + " on it until they sign in" : ""].filter(Boolean).join(" · ") + ".";
return '<section class="cl-qzlg">' + b4Sec(lg.name + " this round") + (say ? '<p class="cl-qzline">' + say + '</p>' : "") +
(played ? stdHTML({ label: lg.name + ", round quiz, " + clStr(k.card.label), key: "rq:" + lg.id + ":" + id, head: "Player", nameW: 96, fit: true,
cols: [{ k: "score", h: "Score", b: true, w: 52, a: "right of " + QZ_N }, { k: "marks", h: "", w: 68, a: "" }], rows: R, zones: CL_TZONES }) : "") +
'<p class="cl-qzfoot">' + foot + '</p></section>';
}).join("") + wait;
}
const QZ_LINES = ["None of the six. There's always next round.", "One of six. The legs are still heavy.", "Two of six. Still stretching.",
"Three of six. Halfway warm.", "Four of six. Warmed up nicely.", "Five of six. Very sharp.", "All six. Your mates have work to do."];
const qzLine = n => QZ_LINES[n] || QZ_LINES[0];
function clQzResult(id, k, e){
const n = qzScore(e), open = clF(id).some(clOpen), mine = clMine(id), toCall = clF(id).filter(f => clOpen(f) && !mine.calls[f.id]).length;
qzReport(id, e);
const x = +e.x || 0;
return '<div class="b4card dark cl-qzres"><span class="cl-kick">Your score</span><div class="cl-qzbig"><b>' + n + '</b><span>of ' + QZ_N + '</span></div>' +
'<p class="cl-when">' + clE(qzLine(n)) + '</p>' + clQzPips(e) + '</div>' +
(typeof xpLineHTML === "function" ? xpLineHTML(x) : "") +
clQzBoardHTML(id, k) +
'<p class="cl-sum">The same six for everyone this round.</p>' +
b4Btn(ico("share") + " Share your score", "clQzShare(" + id + ")") +
(open && toCall ? b4Btn("Call " + clE(k.card.label) + " ›", "clOpenCard(" + id + ")", "dark") : b4Btn("Back to Call It", "clHomeGo()", "dark")) +
b4Btn("Home", "goHome()", "quiet");
}
function clQzShareText(id){
const k = CL.card[id], e = qzMine(id);
const L = (CL.leagues || []).find(l => l.series === (k && k.card.series)) || null, lg = clShareLeague(L && L.id);
return QZ_NAME + ", " + clStr(k && k.card.label) + " · " + (k ? clSeriesName(k.card.series, k.card.series_name) : "") + ": " + qzScore(e) + " of " + QZ_N + " on BALL.\n" +
"The same six for everyone. Can you beat it?\n" + (lg ? clJoinLine(L && L.id) : "Play along: " + clSiteShort());
}
function clQzShare(id){ audio(); clTlm("pl-quiz"); return clShareText(clQzShareText(id)); }

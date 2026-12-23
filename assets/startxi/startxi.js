const SXI_LEVELS = [["easy", "Easy", "Famous sides. The clues are free."], ["normal", "Normal", "Most of them you’ll know. A clue costs a point."],
["hard", "Hard", "Older and domestic finals. Three minutes on the clock."]];
const SXI_TIER = { easy: "easy", normal: "normal", hard: "hard", daily: "normal" };
const SXI_LIVES = 3, SXI_CLOCK_MS = 180000, SXI_WRONG_MS = 10000, SXI_PTS = 3, SXI_START = 20270101, SXI_RECENT = 60, SXI_PARTY_MAX = 6;
const SXI_RUN_KEY = "ball4-startxi-run";
const SXI_COMP = { wc: "World Cup final", euro: "Euro final", ec: "European Cup final", cl: "Champions League final", uc: "UEFA Cup final", el: "Europa League final",
ecl: "Conference League final", cwc: "Cup Winners’ Cup final", ic: "Intercontinental Cup", cwcup: "Club World Cup final", copa: "Copa América final",
lib: "Copa Libertadores final", afcon: "Africa Cup of Nations final", asian: "Asian Cup final", fa: "FA Cup final", dfb: "DFB-Pokal final",
knvb: "KNVB Cup final", cdr: "Copa del Rey final" };
const SXI_POS = { GK: "Goalkeeper", RB: "Right-back", LB: "Left-back", CB: "Centre-back", SW: "Sweeper", RWB: "Right wing-back", LWB: "Left wing-back", DF: "Defender",
DM: "Holding midfield", CM: "Midfield", AM: "Attacking midfield", RM: "Right midfield", LM: "Left midfield", MF: "Midfield", RH: "Right half", LH: "Left half",
CH: "Centre half", RW: "Right wing", LW: "Left wing", OR: "Outside right", OL: "Outside left", IR: "Inside right", IL: "Inside left", CF: "Centre-forward",
ST: "Striker", SS: "Second striker", RF: "Right forward", LF: "Left forward", FW: "Forward" };
const SXI_DEPTH = { CF: 0, ST: 0, SS: 0, FW: 0, OR: 0, IR: 0, IL: 0, OL: 0, RF: 0, LF: 0, LW: 1, RW: 1, AM: 1, LM: 2, RM: 2, CM: 2, MF: 2, DM: 3, RH: 3, CH: 3, LH: 3,
CB: 4, LB: 4, RB: 4, LWB: 4, RWB: 4, SW: 4, DF: 4, GK: 5 };
const SXI_NATS = { england: "England", scotland: "Scotland", wales: "Wales", "northern-ireland": "Northern Ireland", su: "Soviet Union", cs: "Czechoslovakia",
yu: "Yugoslavia", dd: "East Germany" };
let SX = null, SXD = null, SXI_TICK = null, SXI_BUSY = null, SXI_FX = null;
const SXI_DATA = { packs: {}, daily: null, extra: null };
const sxiFold = s => typeof listsNorm === "function" ? listsNorm(s) : String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const sxiShort = n => typeof ttShortName === "function" ? ttShortName(n) : String(n).split(" ").pop();
function sxiSide(r){
const P = r[11].map((p, i) => ({ i, n: p[0], no: p[1] | 0, pos: p[2] || "", cap: !!p[3], q: p[4] ? "Q" + p[4] : null, nat: p[5] || "", clue: p[6] || "", keys: p[7] || [] }));
const sur = m => [...new Set([sxiFold(sxiShort(m.n)), sxiFold(String(m.n).split(" ").pop())])].filter(k => k.length >= 3);
const count = {};
for(const m of P) for(const k of sur(m)) count[k] = (count[k] || 0) + 1;
for(const m of P){ m.s = sur(m); m.k = [...new Set([sxiFold(m.n), ...m.keys, ...m.s.filter(k => count[k] === 1)])].filter(Boolean); }
return { id: r[0], comp: r[1], year: r[2], date: r[3], team: r[4], opp: r[5], gf: r[6], ga: r[7], extra: r[8] || "", nat: r[9] || 0, kit: { c: r[10][0], t: r[10][1] }, P };
}
const sxiTitle = s => (SXI_COMP[s.comp] || "Final") + " " + s.year;
const sxiScoreLine = s => s.team + " " + s.gf + "–" + s.ga + " " + s.opp;
function sxiRows(s){
const P = s.P, line = m => SXI_DEPTH[m.pos];
const side = m => { const t = m.pos; return /^(L|OL)/.test(t) ? 0 : t === "IL" ? 0.5 : t === "IR" ? 1.5 : /^(R|OR)/.test(t) ? 2 : 1; };
let rows;
if(P.every(m => line(m) != null) && P.filter(m => m.pos === "GK").length === 1){
const d = [[], [], [], [], [], []];
P.forEach(m => d[line(m)].push(m.i));
rows = d.filter(r => r.length);
} else {
const k = P.findIndex(m => m.pos === "GK"), rest = P.map(m => m.i).filter(i => i !== (k < 0 ? 0 : k));
rows = [rest.slice(8), rest.slice(4, 8), rest.slice(0, 4), [k < 0 ? 0 : k]];
}
rows = rows.map(r => r.slice().sort((a, b) => side(P[a]) - side(P[b]) || b - a));
const out = [];
for(const r of rows) for(let i = 0; i < r.length; i += 5) out.push(r.slice(i, i + 5));
return out;
}
const sxiShape = s => sxiRows(s).slice(0, -1).reverse().map(r => r.length).join("-");
function sxiDL(a, b, max){
if(typeof listsDL === "function") return listsDL(a, b, max);
if(Math.abs(a.length - b.length) > max) return max + 1;
const d = []; for(let i = 0; i <= a.length; i++) d[i] = [i]; for(let j = 0; j <= b.length; j++) d[0][j] = j;
for(let i = 1; i <= a.length; i++) for(let j = 1; j <= b.length; j++){
d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
if(i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
}
return d[a.length][b.length];
}
const sxiTypo = k => k.length >= 12 ? 2 : k.length >= 7 ? 1 : 0;
function sxiGrade(s, got, pick){
const P = s.P, isQ = v => /^Q\d+$/.test(String(v || ""));
const pq = isQ(pick.q) ? pick.q : null, own = sxiFold(pick.n), names = [own].concat((pick.a || []).filter(k => k && k !== own));
const res = i => got[i] ? { dup: true, i } : { i };
if(pq){ const ms = P.filter(x => x.q === pq), m = ms.find(x => !got[x.i]) || ms[0]; if(m) return res(m.i); }
let hit = P.filter(m => names.some(t => m.k.includes(t)) && !(pq && m.q && m.q !== pq && sxiFold(m.n) !== own && !m.k.slice(0, 2).includes(own)));
if(hit.length > 1){ const open = hit.filter(m => !got[m.i]); hit = open.length ? open : hit; }
if(hit.length === 1 || (hit.length > 1 && !got[hit[0].i])) return res(hit[0].i);
const two = P.filter(m => m.s.includes(own));
if(two.length > 1){ const open = two.find(m => !got[m.i]); return open ? res(open.i) : { dup: true, i: two[0].i }; }
if(pq && P.some(m => m.q === pq)) return {};
if(own.length < 4) return {};
const ow = own.split(" "), last = ow[ow.length - 1];
const close = P.filter(m => !(pq && m.q && m.q !== pq) && (m.k.some(k => { const n = sxiTypo(k); return n && sxiDL(own, k, n) <= n; }) ||
(() => { const mw = sxiFold(m.n).split(" "), b = mw[mw.length - 1];
if(mw.length === 1) return b.length >= 5 && ow.length > 1 && sxiDL(last, b, sxiTypo(b) || 1) <= (sxiTypo(b) || 1);
return ow.length > 1 && ow[0] === mw[0] && last.length >= 5 && sxiDL(last, b, 1) <= 1; })()));
if(close.length === 1) return res(close[0].i);
return {};
}
const sxiPoints = (level, clues) => level === "easy" ? SXI_PTS : Math.max(1, SXI_PTS - (clues | 0));
function sxiClues(s, m){
const out = [];
if(!s.nat && m.nat) out.push({ k: "nat", cc: m.nat, say: sxiNation(m.nat) });
else if(m.clue && /^b\d{4}$/.test(m.clue)) out.push({ k: "born", say: "Born " + m.clue.slice(1) });
else if(m.clue) out.push({ k: "club", say: m.clue });
const f = sxiFold(sxiShort(m.n)).replace(/^(van der |van den |van de |van |von der |von |de la |de |da |di |dos |du |le |la )/, "");
out.push({ k: "init", say: (f.charAt(0) || "?").toUpperCase() });
return out;
}
function sxiNation(cc){
if(SXI_NATS[cc]) return SXI_NATS[cc];
try{ if(typeof lpCountry === "function"){ const n = lpCountry(cc); if(n) return n; } }catch(e){}
try{ return new Intl.DisplayNames(["en"], { type: "region" }).of(String(cc).toUpperCase()); }catch(e){ return String(cc).toUpperCase(); }
}
function sxiDayIndex(key){
const t = k => Date.UTC(Math.floor(k / 10000), Math.floor(k / 100) % 100 - 1, k % 100);
return Math.round((t(key) - t(SXI_START)) / 864e5);
}
function sxiDailyId(D, key){
const i = sxiDayIndex(key);
if(!D || !D.days || !D.days.length || i < 0) return null;
return D.days[i % D.days.length];
}
function sxiDeal(rows, s, level, rnd){
rnd = rnd || Math.random;
const seen = (s.seen || {})[level] || [], set = new Set(seen);
let free = rows.filter(r => !set.has(r[0]));
if(!free.length){ const keep = new Set(seen.slice(-Math.min(SXI_RECENT, Math.floor(rows.length / 2)))); free = rows.filter(r => !keep.has(r[0])); if(!free.length) free = rows; }
const top = free.slice(0, Math.max(1, Math.ceil(free.length / 2)));
return top[Math.floor(rnd() * top.length)];
}
function sxiMark(s, level, id){
s.seen = s.seen || {};
const l = (s.seen[level] || []).filter(x => x !== id); l.push(id);
s.seen[level] = l.slice(-400);
}
function sxiRecord(s, level, pts, named, day){
s.best = s.best || {}; s.runs = s.runs || {}; s.day = s.day || {}; s.dayn = s.dayn || {};
if(day){ if(s.day[day] == null){ s.day[day] = pts; s.dayn[day] = named; } return { best: false, before: 0 }; }
const before = s.best[level] | 0, best = pts > before;
if(best) s.best[level] = pts;
s.runs[level] = (s.runs[level] | 0) + 1;
return { best, before };
}
const sxiGet = u => fetch(u).then(r => { if(!r.ok) throw new Error(u); return r.json(); });
function sxiLoad(level){
return Promise.all([SXI_DATA.packs[level] || sxiGet("assets/startxi/" + level + ".json"), SXI_DATA.extra || sxiGet("assets/startxi/extra.json").catch(() => [])])
.then(([r, x]) => { SXI_DATA.packs[level] = r; SXI_DATA.extra = x; sxiPool(); return r; });
}
function sxiDailyLoad(){
return (SXI_DATA.daily ? Promise.resolve(SXI_DATA.daily) : sxiGet("assets/startxi/daily.json").then(d => (SXI_DATA.daily = d)));
}
function sxiFind(id){
const look = () => { for(const l of ["easy", "normal", "hard"]){ const r = (SXI_DATA.packs[l] || []).find(x => x[0] === id); if(r) return r; } return null; };
const step = levels => { const r = look(); if(r || !levels.length) return Promise.resolve(r); return sxiLoad(levels[0]).then(() => step(levels.slice(1))); };
return step(["easy", "normal", "hard"].filter(l => !SXI_DATA.packs[l]));
}
function sxiPool(){
try{ if(typeof lpLoad !== "function") return; lpLoad("m").then(D => sxiPoolAdd(D && D.player)).catch(() => {}); }catch(e){}
}
function sxiPoolAdd(P){
if(!P || P.sxi || !SXI_DATA.extra || typeof lpAdd !== "function") return;
P.sxi = true;
for(const x of SXI_DATA.extra) lpAdd(P, x[0], lpSub(x[4], x[3]), x[2], x[5] | 0, x[1] ? "Q" + x[1] : "-");
P.w = null; P.lastF = ""; P.lastI = null;
}
try{ if(typeof LP_SITES !== "undefined") LP_SITES.sxq = { list: () => SX && !SX.done ? { id: "sxi", type: "player" } : null,
found: () => SX ? SX.side.P.filter(m => SX.got[m.i] && m.q).map(m => m.q) : [], go: x => sxiDo(x) }; }catch(e){}
const sxiFlag = (cc, w) => cc ? '<img class="sxflag" src="assets/natflags/' + cc + '.png" alt="" width="' + (w || 16) + '" onerror="this.remove()">' : "";
function sxiMix(a, b, t){
const h = x => { const c = parseInt(String(x).replace("#", "").padEnd(6, "0").slice(0, 6), 16); return [c >> 16 & 255, c >> 8 & 255, c & 255]; };
try{ const A = h(a), B = h(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); }catch(e){ return b; }
}
function sxiShirt(s, m, on){
const label = m.no ? String(m.no) : m.pos || "";
const kit = on ? s.kit : { c: sxiMix(s.kit.c, "#1d4a2e", .62), t: "rgba(255,255,255,.82)" };
return typeof ttShirt === "function" ? ttShirt(kit, label) : '<span class="sxno">' + esc(label) + '</span>';
}
function sxiSpot(s, i, o){
const m = s.P[i], got = o.got[i], rev = !!o.done && !got, sel = o.sel === i, cl = (o.clues || [])[i] | 0, C = sxiClues(s, m).slice(0, cl);
const clue = C.map(c => c.k === "nat" ? sxiFlag(c.cc, 14) + '<span>' + esc(c.say) + '</span>' : c.k === "init" ? '<b>' + esc(c.say) + '.</b>' : '<span>' + esc(c.say) + '</span>').join(" ");
const pos = SXI_POS[m.pos] || "";
const aria = got || rev ? m.n + (m.cap ? ", captain" : "") + (rev ? ", not named" : "") : (m.no ? "Number " + m.no + ", " : "") + (pos || "Player") + (m.cap ? ", captain" : "") + (cl ? ", clue: " + C.map(c => c.say).join(", ") : "") + ". Tap for a clue";
const cls = "sxspot" + (got ? " got" : "") + (rev ? " rev" : "") + (sel ? " sel" : "") + (o.fresh === i ? " fresh" : "") + (rev && o.revi != null ? " revi" : "");
return '<button type="button" class="' + cls + '" data-i="' + i + '"' + (rev && o.revi != null ? ' style="--rd:' + (o.revi * 70) + 'ms"' : "") + ' aria-label="' + esc(aria) + '"' +
(o.tap ? ' onclick="sxiTap(' + i + ')"' : ' tabindex="-1"') + (sel ? ' aria-pressed="true"' : "") + '>' +
'<span class="sxshirt">' + sxiShirt(s, m, got || rev) + (m.cap ? '<i class="sxcap" aria-hidden="true">C</i>' : "") + '</span>' +
(got || rev ? '<span class="nm">' + esc(sxiShort(m.n)) + '</span>' + (got && o.who ? '<span class="by">' + esc(o.who(i)) + '</span>' : "")
: '<span class="hint">' + (clue || esc(m.pos || "?")) + '</span>') + '</button>';
}
function sxiPitchHTML(s, o){
const rows = sxiRows(s);
return '<div class="sxpitch" style="--rows:' + rows.length + '"><div class="sxlines" aria-hidden="true"><i class="hw"></i><i class="cc"></i><i class="box"></i><i class="six"></i></div>' +
rows.map(r => '<div class="sxline">' + r.map(i => sxiSpot(s, i, o)).join("") + '</div>').join("") + '</div>';
}
function sxiHeadHTML(s){
const d = typeof listsDate === "function" ? listsDate(s.date) : s.date;
return '<div class="sxhead"><small>' + esc(sxiTitle(s)) + '</small><b><span class="me">' + esc(s.team) + '</span> ' + s.gf + '–' + s.ga + ' ' + esc(s.opp) + '</b>' +
'<em>' + esc([d, s.extra, sxiShape(s)].filter(Boolean).join(" · ")) + '</em></div>';
}
const sxiNamed = () => SX ? SX.got.filter(Boolean).length : 0;
const sxiMM = ms => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };
const sxiLevelName = l => l === "daily" ? "Today’s XI" : (SXI_LEVELS.find(x => x[0] === l) || [])[1] || "";
const sxiMode = () => sxiStore().mode === "party" ? "party" : "solo";
function sxiSetMode(m){ audio(); sxiKeepNames(); const s = sxiStore(); s.mode = m === "party" ? "party" : "solo"; sxiSave(s); render(); }
const sxiNames = () => partyNames().slice(0, SXI_PARTY_MAX);
function sxiKeepNames(){ try{ for(let i = 0; i < SXI_PARTY_MAX; i++){ const el = document.getElementById("sxn" + i); if(el) setPartyName(i, el.value); } }catch(e){} }
function sxiCount(n){ sxiKeepNames(); setPartyCount(n); }
function sxiTodayHTML(){
const key = dayKey(), s = sxiStore();
if(key < SXI_START) return '<div class="sxday soon"><span class="m"><b>Today’s XI</b><small>One eleven a day, the same for everyone. Starts on 1 January.</small></span></div>';
const done = s.day && s.day[key] != null;
return '<button class="sxday" onclick="sxiStart(\'daily\')"' + (SXI_BUSY === "daily" ? " disabled" : "") + '><span class="m"><b>Today’s XI</b><small>' +
(SXI_BUSY === "daily" ? "One moment…" : done ? "Named " + (s.dayn[key] | 0) + " of 11 · " + s.day[key] + " points. Play it again: your first game is the one that counts." : "One eleven a day, the same for everyone.") + '</small></span>' +
'<span class="r">' + (done ? '<b>' + (s.dayn[key] | 0) + '</b><small>of 11</small>' : '<b>›</b>') + '</span></button>';
}
function sxiPickHTML(){
const s = sxiStore(), party = sxiMode() === "party";
const card = l => { const best = (s.best || {})[l[0]] | 0, runs = (s.runs || {})[l[0]] | 0;
return '<button class="sxlvl ' + l[0] + '" onclick="sxiStart(\'' + l[0] + '\')"' + (SXI_BUSY === l[0] ? " disabled" : "") + '><span class="m"><b>' + l[1] + '</b><small>' + esc(SXI_BUSY === l[0] ? "One moment…" : l[2]) + '</small></span>' +
(party ? '<span class="r go" aria-hidden="true"><b>›</b></span>' : '<span class="r"><b>' + (runs ? best : "–") + '</b><small>Best</small></span>') + '</button>'; };
const seg = '<div class="cpseg sxmode" role="group" aria-label="How to play">' + [["solo", "On your own"], ["party", "One name each"]].map(([v, t]) =>
'<button aria-pressed="' + ((party ? "party" : "solo") === v) + '" onclick="sxiSetMode(\'' + v + '\')">' + t + '</button>').join("") + '</div>';
const lead = party ? "Pass the phone. On your turn, name one of the eleven. Right scores his points; then it’s the next of you. Most points wins."
: "A final’s starting eleven, on the pitch in its formation. Name all eleven. Three wrong names and it’s over.";
return b4Page({ title: "Starting XI", ctx: party ? "One name each" : "Pick a level", back: "sxiBack()", cls: "sxpage sx-pick", rules: "xi", body:
seg + '<p class="sxlead">' + lead + '</p>' + (party ? sxiPartyHTML() + '<div class="b6hdr">Pick a level to start</div>' : sxiTodayHTML() + '<div class="b6hdr">Free play</div>') + SXI_LEVELS.map(card).join("") });
}
function sxiPartyHTML(){
const names = sxiNames(), raw = partyRaw().names || [];
return '<div class="b6hdr">How many</div><div class="cpseg" role="group" aria-label="How many players">' +
[2, 3, 4, 5, 6].map(n => '<button aria-pressed="' + (names.length === n) + '" onclick="sxiCount(' + n + ')">' + n + '</button>').join("") + '</div>' +
'<div class="partynames sxnames">' + names.map((n, i) => '<input id="sxn' + i + '" class="partyname" maxlength="16" autocomplete="off" placeholder="Player ' + (i + 1) + '" aria-label="Player ' + (i + 1) + '" value="' +
esc(String(raw[i] || "")) + '" oninput="setPartyName(' + i + ',this.value)" onkeydown="if(event.key===&quot;Enter&quot;){event.stopPropagation();this.blur();}">').join("") + '</div>' +
'<p class="sxnote">One eleven for the table. Player 1 plays on this phone’s account: only their names give XP.</p>';
}
function sxiStart(level){
audio();
if(SXI_BUSY) return;
const daily = level === "daily", key = dayKey();
if(daily && key < SXI_START) return;
const go = row => {
SXI_BUSY = null;
if(!row){ render(); toast("That didn’t load. Try again in a moment.", true); return; }
try{ wakeLock(); }catch(e){}
const st = sxiStore();
if(!daily){ sxiMark(st, level, row[0]); sxiSave(st); }
const party = !daily && sxiMode() === "party";
SX = sxiNew(row, level, daily ? key : 0, party ? (sxiKeepNames(), sxiNames()) : null);
if(SX.party) try{ SX.tg = tgTake("party", SX.party.names); }catch(e){ SX.tg = null; }
SXD = null; SXI_VIEW = "run";
sxiClock();
render();
try{ window.scrollTo(0, 0); }catch(e){}
};
SXI_BUSY = level; render();
if(daily) return sxiDailyLoad().then(D => { const id = sxiDailyId(D, key); return id ? sxiFind(id) : null; }).then(go, () => go(null));
sxiLoad(level).then(rows => go(sxiDeal(rows, sxiStore(), level)), () => go(null));
}
function sxiNew(row, level, day, names){
const side = sxiSide(row), lv = day ? "normal" : level;
return { id: row[0], side, level, lv, day, got: Array(11).fill(0), by: Array(11).fill(-1), pts: Array(11).fill(0), clues: Array(11).fill(0), sel: null,
wrong: 0, lives: SXI_LIVES, left: lv === "hard" ? SXI_CLOCK_MS : 0, msg: "", miss: [], done: false, fresh: null, n: 0,
party: names ? { names, pts: names.map(() => 0), turn: 0, quiet: 0 } : null, xp: 0, xn: 0 };
}
function sxiClock(){
clearInterval(SXI_TICK); SXI_TICK = null;
if(!SX || !SX.left || SX.done) return;
let last = Date.now();
SXI_TICK = setInterval(() => {
if(!SX || SX.done || !SX.left){ clearInterval(SXI_TICK); SXI_TICK = null; return; }
const now = Date.now(); SX.left = Math.max(0, SX.left - (now - last)); last = now;
const el = document.getElementById("sxclock");
if(el){ el.textContent = sxiMM(SX.left); el.classList.toggle("hot", SX.left <= 15000); }
if(!SX.left) return sxiEnd("time");
if(now - (SX.keptAt || 0) > 3000){ SX.keptAt = now; sxiKeep(); }
}, 250);
}
function sxiKeep(){
if(!SX || SX.done) return bdKeep(SXI_RUN_KEY, null);
const o = Object.assign({}, SX); delete o.side; delete o.tg;
bdKeep(SXI_RUN_KEY, o);
}
function sxiTap(i){
if(!SX || SX.done || SX.got[i]) return;
audio();
SX.sel = SX.sel === i ? null : i;
try{ if(typeof popfx === "function") popfx(); }catch(e){}
render();
}
function sxiClue(){
if(!SX || SX.done || SX.sel == null) return;
audio();
const i = SX.sel, C = sxiClues(SX.side, SX.side.P[i]);
if(SX.clues[i] >= C.length) return;
SX.clues[i]++;
const c = C[SX.clues[i] - 1];
try{ a11ySay(c.k === "init" ? "His name starts with " + c.say : c.say); }catch(e){}
render();
}
function sxiDo(x){
if(!SX || SX.done) return;
const pick = typeof x === "string" ? { n: x, q: null, a: [] } : x;
if(!sxiFold(pick.n)) return;
const r = sxiGrade(SX.side, SX.got, pick), P = SX.party, who = P ? P.turn : 0;
SX.n++;
if(r.dup){ SX.msg = sxiShort(SX.side.P[r.i].n) + " is on the pitch already."; render(); return sxiRefocus(); }
if(r.i != null){
const m = SX.side.P[r.i], pts = sxiPoints(SX.lv, SX.clues[r.i]);
SX.got[r.i] = 1; SX.by[r.i] = who; SX.pts[r.i] = pts; SX.fresh = r.i; SX.sel = SX.sel === r.i ? null : SX.sel;
SX.msg = "Yes: " + m.n + (pts < SXI_PTS ? ". " + pts + (pts === 1 ? " point." : " points.") : ".");
if(P){ P.pts[who] += pts; P.quiet = 0; SX.msg = P.names[who] + ": " + m.n + ", " + pts + (pts === 1 ? " point." : " points."); }
if(!P || who === 0) try{ playAdd(SX, progAnswer({ ok: true, tier: SXI_TIER[SX.lv], topic: "finals" })); }catch(e){}
try{ a11ySay(SX.msg); }catch(e){}
if(P) sxiNextTurn();
if(sxiNamed() >= 11) return sxiEnd("all");
render();
sxiFxRight(r.i);
return sxiRefocus();
}
SX.wrong++;
SX.miss.push(pick.n);
if(!P || who === 0) try{ playAdd(SX, progAnswer({ ok: false, tier: SXI_TIER[SX.lv], topic: "finals" })); }catch(e){}
if(P){
SX.msg = P.names[who] + ": " + pick.n + " didn’t start this one.";
P.quiet++;
sxiNextTurn();
try{ a11ySay(SX.msg + " " + P.names[P.turn] + "’s turn."); }catch(e){}
if(P.quiet >= P.names.length * 2) return sxiEnd("quiet");
} else if(SX.left){
SX.left = Math.max(0, SX.left - SXI_WRONG_MS);
SX.msg = pick.n + " didn’t start this one. Ten seconds off.";
try{ a11ySay(SX.msg); }catch(e){}
if(!SX.left) return sxiEnd("time");
} else {
SX.lives--;
SX.msg = pick.n + " didn’t start this one.";
try{ a11ySay(SX.msg + " " + SX.lives + (SX.lives === 1 ? " life left." : " lives left.")); }catch(e){}
if(SX.lives <= 0){ SX.dropFx = true; return sxiEnd("lives"); }
SX.dropFx = true;
}
render();
SX.dropFx = false;
try{ const f = fxk(); if(f) f.wrong("#sxq"); else fb.wrong(null); }catch(e){}
sxiRefocus(true);
}
function sxiNextTurn(){ const P = SX.party; P.turn = (P.turn + 1) % P.names.length; SX.sel = null; }
function sxiPass(){
if(!SX || !SX.party || SX.done) return;
audio();
const P = SX.party;
P.quiet++;
SX.msg = P.names[P.turn] + " passed.";
sxiNextTurn();
if(P.quiet >= P.names.length * 2) return sxiEnd("quiet");
try{ a11ySay(SX.msg + " " + P.names[P.turn] + "’s turn."); }catch(e){}
render();
}
function sxiRefocus(shake){
setTimeout(() => { const q = document.getElementById("sxq"); if(q){ q.value = ""; if(shake) q.classList.add("shake"); try{ q.focus({ preventScroll: true }); }catch(e){} } }, 30);
}
function sxiFxRight(i){
try{
const el = document.querySelector('#stage .sxspot[data-i="' + i + '"]'), f = fxk();
if(el && f) f.right(el); else fb.correct(null);
}catch(e){}
if(SX) SX.fresh = null;
}
function sxiGiveUp(sure){
if(!SX || SX.done) return;
audio();
if(!sure){ SX.confirm = true; return render(); }
sxiEnd("giveup");
}
function sxiEnd(why){
if(!SX || SX.done) return;
clearInterval(SXI_TICK); SXI_TICK = null;
SX.done = true; SX.why = why;
const named = sxiNamed(), pts = SX.pts.reduce((a, b) => a + b, 0), st = sxiStore(), P = SX.party;
const R = P ? { best: false, before: 0 } : sxiRecord(st, SX.level, pts, named, SX.day);
sxiSave(st);
bdKeep(SXI_RUN_KEY, null);
const res = P ? (() => { const top = Math.max(...P.pts), n = P.pts.filter(x => x === top).length; return P.pts[0] === top ? (n > 1 ? "D" : "W") : "L"; })() : null;
if(SX.xn) try{ playLog({ game: "xi", xp: SX.xp, score: P ? P.pts[0] : pts, of: P ? null : 33, result: res,
label: (P ? "One name each · " : "") + sxiLevelName(SX.day ? "daily" : SX.level) + " · " + named + " of 11" }); }catch(e){}
try{ progSave(progLoad()); }catch(e){}
try{ tlmEvent("xi_done", { level: SX.day ? "daily" : SX.level, named, pts, why }); }catch(e){}
if(P) try{ tgSend(SX, "xi", P.pts.slice()); }catch(e){}
SXD = { side: SX.side, got: SX.got.slice(), by: SX.by.slice(), clues: SX.clues.slice(), level: SX.level, day: SX.day, named, pts, why, best: R.best, before: R.before, xp: SX.xp | 0,
party: P ? { names: P.names.slice(), pts: P.pts.slice() } : null, fresh: true };
const go = () => { SX = null; SXI_VIEW = "done"; };
if(typeof soloWipe === "function" && why !== "all") soloWipe(go);
else { go(); render(); try{ window.scrollTo(0, 0); }catch(e){} }
try{
if(named >= 11) celebrate(3, { type: "xiFull", n: 60 });
else if(R.best && pts >= 15){ const f = fxk(); if(f) f.celebrate("record", { at: "#stage .sxhead" }); }
}catch(e){}
}
function sxiAskLeave(){
audio();
if(!SX || SX.done) return sxiClose();
sheet('<h2>Leave this eleven?</h2><p>' + (sxiNamed() ? "It ends here with " + sxiNamed() + " of 11 named, and the rest are shown." : "Nothing named yet.") + '</p>' +
'<button class="b4btn gold" onclick="closeSheet()">Keep going</button><button class="b4btn quiet" onclick="closeSheet();sxiEnd(\'left\')">Leave</button>');
}
function sxiRunHTML(){
const s = SX.side, P = SX.party, hard = !!SX.left || SX.lv === "hard";
const sel = SX.sel != null ? s.P[SX.sel] : null;
const score = '<div class="lssb sxsb"><div class="lssbt" style="--kc:' + esc(s.kit.c) + '"><span><b>' + esc(P ? P.names[P.turn] + "’s turn" : sxiLevelName(SX.day ? "daily" : SX.level)) + '</b><small>' +
esc(P ? P.names.map((n, i) => n + " " + P.pts[i]).join(" · ") : SX.pts.reduce((a, b) => a + b, 0) + " points") + '</small></span></div>' +
'<div class="lsmid"><b>' + sxiNamed() + '/11</b><small>named</small></div>' +
'<div class="lssbt b">' + (P ? '<span><span class="big">' + P.pts[P.turn] + '</span><small>points</small></span>' : hard ? '<span><b id="sxclock" class="sxclock' + (SX.left <= 15000 ? " hot" : "") + '">' + sxiMM(SX.left) + '</b><small>left</small></span>'
: listsBalls(SX.lives, SX.dropFx ? SX.lives : -1)) + '</div></div>';
const clue = sel ? (() => {
const C = sxiClues(s, sel), n = SX.clues[sel.i], next = C[n], free = SX.lv === "easy";
const shown = C.slice(0, n).map(c => '<span class="c">' + (c.k === "nat" ? sxiFlag(c.cc, 18) + esc(c.say) : c.k === "init" ? "Starts with <b>" + esc(c.say) + "</b>" : esc(c.say)) + '</span>').join("");
const word = next ? (next.k === "nat" ? "Nation" : next.k === "club" ? "His club" : next.k === "born" ? "Born" : "Initial") : "";
return '<div class="sxclue" role="region" aria-label="Clues">' + '<div class="t"><b>' + esc((sel.no ? "No. " + sel.no + " · " : "") + (SXI_POS[sel.pos] || "Player")) + (sel.cap ? " · captain" : "") + '</b>' + shown + '</div>' +
(next ? b4Btn(word + (free ? " · free" : " · −1"), "sxiClue()", "dark") : '<small>No more clues for him.</small>') + '</div>';
})() : '<p class="sxtip">' + (SX.n ? "" : "Tap a shirt for a clue. ") + (SX.lv === "easy" ? "Clues are free on Easy." : "A clue costs him a point.") + '</p>';
return b4Page({ title: "Starting XI", ctx: P ? "One name each" : sxiLevelName(SX.day ? "daily" : SX.level), back: "sxiAskLeave()", leave: "sxiAskLeave()", cls: "sxpage sx-run",
score, body: '<span hidden data-sxk="' + sxiKey() + '"></span>' + sxiHeadHTML(s) +
sxiPitchHTML(s, { got: SX.got, sel: SX.sel, clues: SX.clues, fresh: SX.fresh, tap: true, who: P ? i => P.names[SX.by[i]] || "" : null }) + clue +
'<div class="lspin sxpin">' + (SX.msg ? '<p class="lsmsg" role="status">' + esc(SX.msg) + '</p>' : "") +
lpFieldHTML("sxq", P ? "Name a player, " + esc(P.names[P.turn]) : "Name a player", "Name a player in this eleven") + '</div>' +
'<div class="sxacts">' + (P ? b4Btn("Pass", "sxiPass()", "quiet") : "") +
(SX.confirm ? '<div class="lsconfirm"><span>Give up and see the rest?</span>' + b4Btn("Give up", "sxiGiveUp(true)", "dark") + b4Btn("Keep going", "SX.confirm=false;render()", "quiet") + '</div>'
: b4Btn(P ? "Show the rest" : "Give up", "sxiGiveUp()", "quiet")) + '</div>' });
}
const sxiKey = () => [SX.id, sxiNamed(), SX.wrong, SX.sel, SX.clues.join(""), SX.party ? SX.party.turn : "", SX.n, SX.confirm ? 1 : 0].join("-");
function sxiDoneHTML(){
const D = SXD, s = D.side, st = sxiStore(), P = D.party;
const head = D.named >= 11 ? "All eleven" : D.named ? D.named + " of 11 named" : "None this time";
const why = { lives: "Three wrong names.", time: "The clock ran out.", giveup: "You gave up.", left: "You left it there.", quiet: "Nobody could name another.", all: "Every man named." }[D.why] || "";
const order = s.P.map(m => m.i);
const revi = {}; let k = 0; for(const i of order) if(!D.got[i]) revi[i] = k++;
const pitch = sxiPitchHTML(s, { got: D.got, done: true, tap: false, revi: D.fresh ? 0 : null, who: P ? i => P.names[D.by[i]] || "" : null });
let top = "";
if(P){
const sc = P.pts, best = Math.max(...sc), tops = sc.map((x, i) => x === best ? i : -1).filter(i => i >= 0);
const places = sc.map(x => 1 + sc.filter(y => y > x).length), ord = sc.map((_, i) => i).sort((a, b) => sc[b] - sc[a] || a - b);
top = b4Q(tops.length > 1 ? "All square" : esc(P.names[tops[0]]) + " wins", esc(head + ". " + why)) +
(typeof stdHTML === "function" ? stdHTML({ label: "Full time", head: "Player", rank: true, crest: false, fit: true, cls: "trlft",
cols: [{ k: "s", h: "Points", b: true, a: "points" }], rows: ord.map(i => ({ pos: places[i], tie: places.filter(x => x === places[i]).length > 1, name: esc(P.names[i]), vals: { s: sc[i] }, me: i === 0 })) }) : "");
} else {
const best = D.day ? null : (st.best || {})[D.level] | 0;
top = '<div class="sxscore"><span><b>' + D.named + '</b>of 11</span><span><b>' + D.pts + '</b>points</span>' +
(D.day ? '<span class="g"><b>' + sxiDayNo(D.day) + '</b>day</span>' : D.best ? '<span class="g nb"><b>New</b>best</span>' : '<span class="g"><b>' + best + '</b>best</span>') + '</div>' +
b4Q(esc(head), esc(why));
}
const xp = typeof xpLineHTML === "function" ? xpLineHTML(D.xp, P ? P.names[0] : undefined) : "";
const again = D.day ? b4Btn("Free play", "sxiBack()", "gold") : b4Btn(P ? "Play again" : "Next eleven", "sxiStart('" + D.level + "')", "gold");
return b4Page({ title: "Starting XI", ctx: P ? "Full time · One name each" : sxiLevelName(D.day ? "daily" : D.level), back: "sxiBack()", cls: "sxpage sx-done", body:
top + xp + sxiHeadHTML(s) + pitch +
'<div class="sxbtns">' + again + b4Btn("Share", "sxiShare()", "dark") + '</div>' +
'<div class="sxbtns">' + (D.day ? "" : b4Btn("Change level", "sxiBack()", "quiet")) + b4Btn("Home", "sxiClose()", "quiet") + '</div>' });
}
const sxiDayNo = key => sxiDayIndex(key) + 1;
function sxiShareText(D){
const s = D.side, dots = s.P.map(m => D.got[m.i] ? "●" : "○").join("");
const what = sxiTitle(s) + " · " + s.team;
if(D.party) return "BALL · Starting XI, one name each\n" + what + "\n" + D.party.names.map((n, i) => n + " " + D.party.pts[i]).join(", ") + "\n" + ballLink("xi");
return "BALL · Starting XI" + (D.day ? " #" + sxiDayNo(D.day) : ", " + sxiLevelName(D.level)) + "\n" + what + "\n" + dots + " " + D.named + " of 11, " + D.pts + " points\n" + ballDare("xi", D.pts);
}
function sxiShare(){
audio();
if(!SXD) return;
try{ tlmEvent("share", { what: "xi" }); }catch(e){}
const text = sxiShareText(SXD);
try{ if(navigator.share) return navigator.share({ title: "BALL", text }).catch(() => {}); }catch(e){}
try{ navigator.clipboard.writeText(text).then(() => toast("Copied. Send it on."), () => toast("Could not copy", true)); }catch(e){ toast("Could not copy", true); }
}
function sxiCarry(){
const o = bdKept(SXI_RUN_KEY);
if(!o || !o.id) return sxiFresh();
audio();
SXI_BUSY = "carry"; render();
sxiFind(o.id).then(row => {
SXI_BUSY = null;
if(!row) return sxiFresh();
SX = Object.assign(sxiNew(row, o.level, o.day, o.party ? o.party.names : null), o, { side: sxiSide(row), done: false, confirm: false, fresh: null, dropFx: false });
if(SX.party) try{ SX.tg = tgTake("party", SX.party.names); }catch(e){ SX.tg = null; }
SXI_VIEW = "run"; sxiPool(); sxiClock(); render();
}, () => { SXI_BUSY = null; render(); toast("That didn’t load. Try again in a moment.", true); });
}
function sxiFresh(){ audio(); bdKeep(SXI_RUN_KEY, null); SXI_BUSY = null; render(); }
function sxiKeptOk(o){ return !!(o && o.id && !o.done && (!o.day || o.day === dayKey())); }
function sxiClose(){
clearInterval(SXI_TICK); SXI_TICK = null;
if(SX && !SX.done) sxiKeep();
SXI_VIEW = null; SX = null; SXD = null;
render();
try{ feelScrollBack("home"); }catch(e){}
}
function sxiBack(){
audio();
if(SXI_VIEW === "done"){ SXD = null; SXI_VIEW = "pick"; render(); return; }
sxiClose();
}
function sxiRender(st){
if(SXI_VIEW === "run" && SX && !SX.done){ try{ if(st.querySelector("[data-sxk='" + sxiKey() + "']")){ b6Paper(true); return; } }catch(e){} }
if(SXI_VIEW === "run" && !SX) SXI_VIEW = "pick";
if(SXI_VIEW === "done" && !SXD) SXI_VIEW = "pick";
if(SXI_VIEW === "pick" && !SX){
const o = bdKept(SXI_RUN_KEY);
if(sxiKeptOk(o) && typeof bdKeptPage === "function"){
st.innerHTML = bdKeptPage("Starting XI", "sxpage", sxiLevelName(o.day ? "daily" : o.level) + " · " + (o.got || []).filter(Boolean).length + " of 11 named" +
(o.party ? " · " + o.party.names.map((n, i) => n + " " + o.party.pts[i]).join(", ") : ""), "sxiCarry()", "sxiFresh()", "sxiBack()");
return;
}
if(o && !sxiKeptOk(o)) bdKeep(SXI_RUN_KEY, null);
}
st.innerHTML = SXI_VIEW === "run" ? sxiRunHTML() : SXI_VIEW === "done" ? sxiDoneHTML() : sxiPickHTML();
if(SXI_VIEW === "run" && SX) sxiKeep();
if(SXI_VIEW === "done" && SXD) SXD.fresh = false;
}
if(typeof module !== "undefined" && module.exports) module.exports = { sxiSide, sxiRows, sxiShape, sxiGrade, sxiPoints, sxiClues, sxiDayIndex, sxiDailyId, sxiDeal, sxiRecord, sxiTitle, SXI_START };

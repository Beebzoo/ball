const LNK = { pack: null, daily: null, busy: null, fail: false };
const LNK_KEEP = "ball4-link-run";
const LNK_LIVES = 3, LNK_EXTRA = 3, LNK_CLOCK = 15, LNK_PARTY_MAX = 6;
const LNK_LEVELS = [["easy", "Easy", "Household names, one man between them."], ["normal", "Normal", "Household names, two men between them."],
["hard", "Hard", "Less famous at one end, and sometimes three between."]];
const LNK_CPU = { easy: { name: "The Kitman", lim: 1, best: 0.45, miss: 0.3 }, medium: { name: "The Scout", lim: 1, best: 0.65, miss: 0.15 }, hard: { name: "The Gaffer", lim: 2, best: 0.75, miss: 0.1 } };
const LNK_START = 20270101;
let LK = null, LKD = null, LNK_TIMER = null, LNK_TICK = null;
const lnkB36 = (s, i) => parseInt(s.substr(2 * i, 2), 36);
function lnkReady(p, d){
const N = p.n.length, P = { raw: p, n: p.n, N, lv: p.l, c: p.c.split(","), k: p.k, built: p.built,
y: i => { const v = p.y.substr(2 * i, 2); return v === "zz" ? 0 : 1850 + parseInt(v, 36); }, f: i => lnkB36(p.f, i) };
P.mem = p.s.map(s => { let x = 0; return s[3].map(g => (x += g)); });
P.of = Array.from({ length: N }, () => []);
P.mem.forEach((m, si) => { for(const i of m) P.of[i].push(si); });
P.q = new Map(Object.entries(p.q || {}).map(([i, q]) => [q, +i]));
P.hay = p.n.map(n => ttHay(ttFold(n)));
P.al = (p.al || []).map(([a, i]) => [ttHay(a), i]);
LNK.pack = P; LNK.daily = d || { start: LNK_START, days: [] };
return P;
}
function lnkLoad(){
if(LNK.pack) return Promise.resolve(LNK.pack);
if(LNK.busy) return LNK.busy;
const get = f => fetch("assets/link/" + f).then(r => { if(!r.ok) throw new Error(f); return r.json(); });
return (LNK.busy = Promise.all([get("link.json"), get("daily.json").catch(() => null)]).then(([p, d]) => { LNK.busy = null; LNK.fail = false; return lnkReady(p, d); },
e => { LNK.busy = null; LNK.fail = true; throw e; }));
}
const lnkL = i => +LNK.pack.lv[i];
const lnkName = i => LNK.pack.n[i] || "?";
const lnkFlag = i => { const c = LNK.pack.c[i]; return c && typeof ttFlag === "function" ? ttFlag(c, 18, "lkflag") : ""; };
function lnkSquad(si){
const s = LNK.pack.raw.s[si], club = LNK.pack.k[s[0]];
return s[2] === 1 ? club + ", World Cup " + s[1] : s[2] === 2 ? club + ", Euro " + s[1] : club + " " + s[1] + "-" + String(s[1] + 1).slice(-2);
}
function lnkTogether(a, b){
const P = LNK.pack, A = new Set(P.of[a]);
return P.of[b].filter(si => A.has(si)).sort((x, y) => P.raw.s[x][1] - P.raw.s[y][1] || P.raw.s[x][2] - P.raw.s[y][2]);
}
const lnkMates = (a, b) => a !== b && lnkTogether(a, b).length > 0;
function lnkWay(a, b, ok, depth){
const P = LNK.pack; ok = ok || (() => true); depth = depth || 6;
if(a === b) return [];
const par = new Map([[a, null]]); let fr = [a];
for(let k = 0; k < depth && fr.length; k++){
const nx = [];
for(const x of fr) for(const si of P.of[x]) for(const y of P.mem[si]){
if(par.has(y)) continue;
par.set(y, [x, si]);
if(y === b){ const out = []; let c = b; while(c !== a){ const [p, s] = par.get(c); out.unshift([c, s]); c = p; } return out; }
if(ok(y)) nx.push(y);
}
fr = nx;
}
return null;
}
function lnkNiceWay(a, b){
const full = lnkWay(a, b); if(!full) return null;
for(const lim of [1, 2]){ const w = lnkWay(a, b, i => lnkL(i) <= lim); if(w && w.length === full.length) return w; }
return full;
}
function lnkDist(a, b, ok, depth){ const w = lnkWay(a, b, ok, depth); return w ? w.length : 99; }
function lnkRing(a, ok, depth){
const P = LNK.pack, d = new Map([[a, 0]]); let fr = [a];
for(let k = 1; k <= depth && fr.length; k++){ const nx = [];
for(const x of fr) for(const si of P.of[x]) for(const y of P.mem[si]){ if(d.has(y)) continue; d.set(y, k); if(ok(y)) nx.push(y); }
fr = nx; }
return d;
}
function lnkSearch(q, max){
const P = LNK.pack, f = ttTyped(q);
if(!P || !f) return [];
const toks = f.split(" ").map(t => " " + t), full = " " + f, out = [], seen = new Set(), exact = new Set();
const look = (h, i) => { for(const t of toks) if(!h.includes(t)) return; if(h === full || h.startsWith(full + "  ")) exact.add(i); if(!seen.has(i)){ seen.add(i); out.push(i); } };
for(let i = 0; i < P.N; i++) look(P.hay[i], i);
for(const [h, i] of P.al) look(h, i);
out.sort((a, b) => (exact.has(b) - exact.has(a)) || P.f(b) - P.f(a) || a - b);
return out.slice(0, max || 6);
}
const lnkEnd = i => (lnkL(i) === 0 && LNK.pack.f(i) >= 50) || LNK.pack.f(i) >= 80;
const lnkEndHard = i => lnkEnd(i) || (lnkL(i) <= 1 && LNK.pack.f(i) >= 45);
let LNK_ENDS = null;
const lnkEnds = () => LNK_ENDS || (LNK_ENDS = Array.from({ length: LNK.pack.N }, (_, i) => i).filter(lnkEnd));
function lnkDeal(level, rnd, avoid){
rnd = rnd || Math.random; avoid = avoid || new Set();
const ends = lnkEnds(), em = i => lnkL(i) <= 1, known = i => lnkL(i) <= 2;
const par = level === "easy" ? [2] : level === "hard" ? [3, 4] : [3];
for(let tries = 0; tries < 60; tries++){
const a = ends[Math.floor(rnd() * ends.length)];
const full = lnkRing(a, () => true, 4), fair = lnkRing(a, level === "hard" ? known : em, 4);
const far = level === "hard" ? i => lnkEndHard(i) : lnkEnd;
const pool = [];
for(const [b, d] of fair) if(b !== a && par.includes(d) && full.get(b) === d && far(b) && !avoid.has(Math.min(a, b) + "-" + Math.max(a, b))) pool.push(b);
if(!pool.length) continue;
const b = pool[Math.floor(rnd() * pool.length)];
return { a, b, par: full.get(b) };
}
return null;
}
function lnkDayIndex(key){
const k = key || dayKey(), y = Math.floor(k / 1e4), m = Math.floor(k / 100) % 100, d = k % 100, s = LNK.daily.start || LNK_START;
return Math.round((new Date(y, m - 1, d) - new Date(Math.floor(s / 1e4), Math.floor(s / 100) % 100 - 1, s % 100)) / 864e5);
}
function lnkToday(key){
const D = LNK.daily, i = lnkDayIndex(key);
if(!D || i < 0 || i >= (D.days || []).length) return null;
const [qa, qb, par] = D.days[i], a = LNK.pack.q.get(qa), b = LNK.pack.q.get(qb);
if(a === undefined || b === undefined) return null;
return { a, b, par, day: key || dayKey(), n: i + 1 };
}
function lnkRecordRun(level, linked, xp){
const s = linkStore(); s.runs[level] = (s.runs[level] | 0) + 1;
const best = linked > (s.best[level] | 0); if(best) s.best[level] = linked;
linkSave(s); return best;
}
function lnkRecordDay(day, o){ const s = linkStore(); if(!s.days[day]) s.days[day] = o; s.runs.daily = (s.runs.daily | 0) + 1; linkSave(s); }
const lnkDayDone = day => { try{ return linkStore().days[day || dayKey()] || null; }catch(e){ return null; } };
function lnkNewSolo(kind, level){
const P = LNK.pack;
if(kind === "daily"){
const t = lnkToday(); if(!t) return null;
return { kind, level: "normal", built: P.built, a: t.a, b: t.b, par: t.par, day: t.day, dayN: t.n, chain: [[t.a, -1]], lives: LNK_LIVES, moves: 0, hints: 0, xp: 0, xn: 0, say: "", linked: 0, pairs: [] };
}
const p = lnkDeal(level); if(!p) return null;
return { kind: "run", level, built: P.built, a: p.a, b: p.b, par: p.par, chain: [[p.a, -1]], lives: LNK_LIVES, moves: 0, hints: 0, xp: 0, xn: 0, say: "", linked: 0, onpar: 0, pairs: [] };
}
function lnkStart(kind, level){
audio();
lnkLoad().then(() => {
const k = kind === "daily" ? lnkKept() : null;
if(k && k.kind === "daily"){ LK = k; LK.touched = false; LKD = null; LINK_VIEW = "run"; render(); return; }
if(kind === "daily" && lnkDayDone()) return lnkDayShow();
const g = lnkNewSolo(kind, level);
if(!g){ toast(kind === "daily" ? "Today's Link isn't ready yet." : "Couldn't deal a pair. Try again.", true); return; }
LK = g; LKD = null; LINK_VIEW = "run";
try{ tlmEvent("game_open", { g: "link", m: kind === "daily" ? "daily" : level }); }catch(e){}
render(); try{ window.scrollTo(0, 0); }catch(e){}
}, () => { toast("Couldn't load Link. Check your signal.", true); render(); });
}
function lnkStartCpu(level){
audio();
lnkLoad().then(() => {
const s = linkStore(); s.cpu = level; linkSave(s);
const p = lnkDeal("normal"); if(!p) return toast("Couldn't deal a pair. Try again.", true);
LK = { kind: "cpu", level: "normal", cpu: level, built: LNK.pack.built, a: p.a, b: p.b, par: p.par, mine: [[p.a, -1]], theirs: [[p.a, -1]], turn: 0, round: 1, won: [0, 0], turns: 0, xp: 0, xn: 0, say: "", rounds: [] };
LKD = null; LINK_VIEW = "run";
try{ tlmEvent("game_open", { g: "link", m: "cpu-" + level }); }catch(e){}
render(); try{ window.scrollTo(0, 0); }catch(e){}
}, () => toast("Couldn't load Link. Check your signal.", true));
}
function lnkCur(){ const c = LK.kind === "cpu" ? LK.mine : LK.chain; return c[c.length - 1][0]; }
function lnkGive(i){
if(!LK || LK.lock) return;
audio();
if(LK.kind === "cpu") return lnkCpuGive(i);
const cur = lnkCur(), used = LK.chain.some(x => x[0] === i);
if(used){ LK.say = lnkName(i) + " is in your chain already."; try{ a11ySay(LK.say); }catch(e){} return lnkDrawRun(); }
const tog = lnkTogether(cur, i);
const tier = LK.level === "easy" ? "easy" : LK.level === "hard" ? "hard" : "normal";
if(!tog.length){
LK.lives--; LK.bad = i;
try{ playAdd(LK, progAnswer({ ok: false, tier, topic: "career" })); }catch(e){}
try{ fb.wrong(null); }catch(e){}
LK.say = lnkName(i) + " never played with " + lnkName(cur) + " in our squads." + (LK.lives ? " " + LK.lives + (LK.lives === 1 ? " life" : " lives") + " left." : "");
try{ a11ySay(LK.say); }catch(e){}
if(LK.lives <= 0) return lnkPairOver(false, "lives");
return lnkDrawRun();
}
LK.moves++; LK.bad = null;
LK.chain.push([i, tog[0]]);
try{ playAdd(LK, progAnswer({ ok: true, tier, topic: "career" })); }catch(e){}
try{ fb.correct(null); }catch(e){}
if(i === LK.b) return lnkPairOver(true);
LK.say = lnkName(i) + ": " + lnkSquad(tog[0]) + (tog.length > 1 ? " and " + (tog.length - 1) + " more" : "") + ".";
try{ a11ySay(LK.say); }catch(e){}
if(LK.moves >= LK.par + LNK_EXTRA) return lnkPairOver(false, "moves");
lnkDrawRun();
}
function lnkHint(){
if(!LK || LK.lock || LK.kind === "cpu") return;
audio();
const w = lnkNiceWay(lnkCur(), LK.b);
if(!w || !w.length) return;
LK.moves++; LK.hints++;
LK.hint = lnkSquad(w[0][1]);
LK.say = "Try someone from " + LK.hint + ".";
try{ a11ySay(LK.say); }catch(e){}
if(LK.moves >= LK.par + LNK_EXTRA) return lnkPairOver(false, "moves");
lnkDrawRun();
}
function lnkAskGiveUp(){
audio();
if(!LK) return;
sheet('<h2>Give up on this one?</h2><p>' + (LK.kind === "daily" ? "Today's Link ends here, and the shortest way shows." : "It costs a life, and the shortest way shows.") + '</p>' +
'<button class="b4btn gold" onclick="closeSheet()">Keep going</button><button class="b4btn quiet" onclick="closeSheet();lnkPairOver(false,\'gave\')">Give up</button>');
}
function lnkPairOver(ok, why){
if(!LK) return;
const g = LK, way = lnkNiceWay(g.a, g.b) || [];
g.pairs.push({ a: g.a, b: g.b, par: g.par, chain: g.chain.slice(), ok, moves: g.moves, hints: g.hints, way, why });
if(ok){ g.linked++; if(g.moves <= g.par) g.onpar = (g.onpar | 0) + 1; }
if(g.kind === "daily") return lnkFinish();
if(!ok && why !== "lives") g.lives--;
if(g.lives <= 0) return lnkFinish();
g.lock = true; g.over = { ok, way, moves: g.moves, why };
try{ if(ok) celebrate(2, { type: "linkPair" }); }catch(e){}
lnkDrawRun();
}
function lnkNextPair(){
if(!LK || !LK.over) return;
audio();
const avoid = new Set(LK.pairs.map(p => Math.min(p.a, p.b) + "-" + Math.max(p.a, p.b)));
const p = lnkDeal(LK.level, null, avoid);
if(!p) return lnkFinish();
Object.assign(LK, { a: p.a, b: p.b, par: p.par, chain: [[p.a, -1]], moves: 0, hints: 0, hint: null, say: "", lock: false, over: null, bad: null });
render(); try{ window.scrollTo(0, 0); }catch(e){}
}
function lnkFinish(){
const g = LK; if(!g) return;
clearTimeout(LNK_TIMER);
const last = g.pairs[g.pairs.length - 1];
let best = false;
if(g.kind === "daily"){
lnkRecordDay(g.day, { ok: last.ok ? 1 : 0, m: last.moves, h: last.hints, par: g.par, c: last.chain.map(x => x.slice()), b: g.built });
if(g.xn) try{ playLog({ id: "link-" + g.day, game: "link", xp: g.xp, score: last.ok ? last.moves : null, of: g.par, result: null, label: "Today's Link · " + (last.ok ? "linked in " + last.moves + ", par " + g.par : "not linked") }); }catch(e){}
try{ tlmEvent("link_done", { m: "daily", ok: last.ok ? 1 : 0, moves: last.moves, hints: last.hints }); }catch(e){}
} else {
best = lnkRecordRun(g.level, g.linked);
if(g.xn) try{ playLog({ game: "link", xp: g.xp, score: g.linked, label: lnkLevelName(g.level) + " · " + g.linked + (g.linked === 1 ? " link" : " links") }); }catch(e){}
try{ tlmEvent("link_done", { m: g.level, linked: g.linked }); }catch(e){}
}
LKD = Object.assign({}, g, { best });
bdKeep(LNK_KEEP, null);
soloWipe(() => { LK = null; LINK_VIEW = "done"; });
try{ if(g.kind === "daily" ? last.ok : best && g.linked >= 3) celebrate(3, { type: "linkDone" }); }catch(e){}
}
const lnkLevelName = l => (LNK_LEVELS.find(x => x[0] === l) || [])[1] || "";
function lnkCpuGive(i){
const g = LK; if(g.turn !== 0 || g.lock) return;
const cur = g.mine[g.mine.length - 1][0];
if(g.mine.some(x => x[0] === i)){ g.say = lnkName(i) + " is in your chain already."; try{ a11ySay(g.say); }catch(e){} return lnkDrawRun(); }
const tog = lnkTogether(cur, i);
if(!tog.length){
try{ playAdd(g, progAnswer({ ok: false, tier: "normal", topic: "career" })); fb.wrong(null); }catch(e){}
g.say = lnkName(i) + " never played with " + lnkName(cur) + " in our squads. Your turn's gone.";
} else {
g.mine.push([i, tog[0]]);
try{ playAdd(g, progAnswer({ ok: true, tier: "normal", topic: "career" })); fb.correct(null); }catch(e){}
if(i === g.b) return lnkCpuRoundOver(0);
g.say = lnkName(i) + ": " + lnkSquad(tog[0]) + ".";
}
try{ a11ySay(g.say); }catch(e){}
g.turn = 1; g.turns++;
lnkDrawRun();
lnkCpuSoon();
}
function lnkCpuPass(){ const g = LK; if(!g || g.kind !== "cpu" || g.turn !== 0 || g.lock) return; audio(); g.say = "You passed."; g.turn = 1; g.turns++; lnkDrawRun(); lnkCpuSoon(); }
function lnkCpuSoon(){ clearTimeout(LNK_TIMER); const run = LK; LNK_TIMER = setTimeout(() => { if(LK === run && run && run.turn === 1) lnkCpuMove(); }, 1300); }
function lnkCpuPick(g, rnd){
rnd = rnd || Math.random;
const C = LNK_CPU[g.cpu] || LNK_CPU.medium, cur = g.theirs[g.theirs.length - 1][0], used = new Set(g.theirs.map(x => x[0]));
if(rnd() < C.miss) return null;
const knows = i => lnkL(i) <= C.lim || i === g.b;
if(rnd() < C.best){ const w = lnkWay(cur, g.b, knows, 6); if(w && w.length && !used.has(w[0][0])) return w[0][0]; }
const P = LNK.pack, opts = [];
for(const si of P.of[cur]) for(const y of P.mem[si]) if(y !== cur && !used.has(y) && knows(y)) opts.push(y);
if(!opts.length) return null;
let pick = null, d = 99;
for(let k = 0; k < 3; k++){ const y = opts[Math.floor(rnd() * opts.length)], dy = lnkDist(y, g.b, knows, 4); if(dy < d){ d = dy; pick = y; } }
return pick;
}
function lnkCpuMove(){
const g = LK; if(!g || g.turn !== 1) return;
const C = LNK_CPU[g.cpu] || LNK_CPU.medium, y = lnkCpuPick(g);
if(y == null) g.say = C.name + " can't think of one.";
else {
const si = lnkTogether(g.theirs[g.theirs.length - 1][0], y)[0];
g.theirs.push([y, si]);
if(y === g.b) return lnkCpuRoundOver(1);
g.say = C.name + ": " + lnkName(y) + " (" + lnkSquad(si) + ").";
}
try{ a11ySay(g.say); }catch(e){}
g.turn = 0;
if(g.turns >= 24) return lnkCpuRoundOver(-1);
lnkDrawRun();
}
function lnkCpuRoundOver(who){
const g = LK; clearTimeout(LNK_TIMER);
if(who >= 0) g.won[who]++;
g.rounds.push({ a: g.a, b: g.b, par: g.par, mine: g.mine.slice(), theirs: g.theirs.slice(), who, way: lnkNiceWay(g.a, g.b) || [] });
const C = LNK_CPU[g.cpu] || LNK_CPU.medium;
g.say = who === 0 ? "You linked them first." : who === 1 ? C.name + " linked them first." : "Nobody got there. A draw.";
try{ a11ySay(g.say); }catch(e){}
if(g.won[0] >= 2 || g.won[1] >= 2 || g.rounds.length >= 3) return lnkCpuFinish();
g.lock = true; g.over = { who };
try{ if(who === 0) celebrate(2, { type: "linkPair" }); }catch(e){}
lnkDrawRun();
}
function lnkCpuNext(){
const g = LK; if(!g || !g.over) return;
audio();
const avoid = new Set(g.rounds.map(p => Math.min(p.a, p.b) + "-" + Math.max(p.a, p.b))), p = lnkDeal("normal", null, avoid);
if(!p) return lnkCpuFinish();
Object.assign(g, { a: p.a, b: p.b, par: p.par, mine: [[p.a, -1]], theirs: [[p.a, -1]], turn: g.rounds.length % 2, turns: 0, lock: false, over: null, say: "" });
render(); try{ window.scrollTo(0, 0); }catch(e){}
if(g.turn === 1) lnkCpuSoon();
}
function lnkCpuFinish(){
const g = LK; clearTimeout(LNK_TIMER);
const res = g.won[0] > g.won[1] ? "W" : g.won[0] < g.won[1] ? "L" : "D", C = LNK_CPU[g.cpu] || LNK_CPU.medium;
const s = linkStore(); s.runs.cpu = (s.runs.cpu | 0) + 1; if(res === "W") s.wins = (s.wins | 0) + 1; linkSave(s);
if(g.xn) try{ playLog({ game: "link", xp: g.xp, score: g.won[0], result: res, label: (res === "W" ? "Won " : res === "L" ? "Lost " : "Drew ") + g.won[0] + "–" + g.won[1] + " v " + C.name }); }catch(e){}
try{ tlmEvent("link_done", { m: "cpu-" + g.cpu, res }); }catch(e){}
LKD = Object.assign({}, g, { res }); bdKeep(LNK_KEEP, null);
soloWipe(() => { LK = null; LINK_VIEW = "done"; });
try{ if(res === "W") celebrate(3, { type: "matchWon" }); }catch(e){}
}
const lnkPartyNames = () => partyNames().slice(0, LNK_PARTY_MAX);
function lnkPartyKeep(){ try{ for(let i = 0; i < LNK_PARTY_MAX; i++){ const el = document.getElementById("lkn" + i); if(el) setPartyName(i, el.value); } }catch(e){} }
function lnkPartyCount(n){ lnkPartyKeep(); setPartyCount(n); }
function lnkChainStart(){
audio(); lnkPartyKeep();
lnkLoad().then(() => {
const names = lnkPartyNames(), ends = lnkEnds(), a = ends[Math.floor(Math.random() * ends.length)];
LK = { kind: "chain", built: LNK.pack.built, names, out: [], turn: 0, chain: [[a, -1]], ready: false, left: LNK_CLOCK, say: "", score: names.map(() => 0), xp: 0, xn: 0 };
LKD = null; LINK_VIEW = "chain";
try{ tlmEvent("game_open", { g: "link", m: "chain" }); }catch(e){}
render(); try{ window.scrollTo(0, 0); }catch(e){}
}, () => toast("Couldn't load Link. Check your signal.", true));
}
function lnkChainGo(){
const g = LK; if(!g || g.kind !== "chain" || g.ready) return;
audio(); g.ready = true; g.left = LNK_CLOCK; g.say = "";
lnkClock(); render();
try{ const el = document.getElementById("lksearch"); if(el) el.focus(); }catch(e){}
}
function lnkClock(){
clearInterval(LNK_TICK);
const run = LK;
LNK_TICK = setInterval(() => {
if(LK !== run || !run || !run.ready){ clearInterval(LNK_TICK); return; }
run.left--;
const bar = document.querySelector(".lkclock i"), t = document.querySelector(".lkclock b");
if(bar) bar.style.width = Math.max(0, run.left / LNK_CLOCK * 100) + "%";
if(t) t.textContent = Math.max(0, run.left);
if(run.left <= 0){ clearInterval(LNK_TICK); lnkChainOut("Time's up for " + run.names[run.turn] + "."); }
}, 1000);
}
function lnkChainGive(i){
const g = LK; if(!g.ready) return;
const cur = g.chain[g.chain.length - 1][0], who = g.names[g.turn];
if(g.chain.some(x => x[0] === i)) return lnkChainOut(lnkName(i) + " is in the chain already. " + who + " is out.");
const tog = lnkTogether(cur, i);
if(!tog.length) return lnkChainOut(lnkName(i) + " never played with " + lnkName(cur) + " in our squads. " + who + " is out.");
clearInterval(LNK_TICK);
g.chain.push([i, tog[0]]); g.score[g.turn]++;
if(g.turn === 0) try{ playAdd(g, progAnswer({ ok: true, tier: "normal", topic: "career" })); }catch(e){}
try{ fb.correct(null); }catch(e){}
g.say = who + ": " + lnkName(i) + " (" + lnkSquad(tog[0]) + ").";
try{ a11ySay(g.say); }catch(e){}
lnkChainNext();
}
function lnkChainOut(say){
const g = LK; clearInterval(LNK_TICK);
g.out.push(g.turn); g.say = say;
try{ fb.wrong(null); }catch(e){}
try{ a11ySay(say); }catch(e){}
if(g.names.length - g.out.length <= 1) return lnkChainFinish();
lnkChainNext();
}
function lnkChainNext(){
const g = LK, n = g.names.length;
for(let d = 1; d <= n; d++){ const i = (g.turn + d) % n; if(!g.out.includes(i)){ g.turn = i; break; } }
g.ready = false; g.left = LNK_CLOCK;
const P = LNK.pack, cur = g.chain[g.chain.length - 1][0], used = new Set(g.chain.map(x => x[0]));
if(!P.of[cur].some(si => P.mem[si].some(y => !used.has(y) && lnkL(y) <= 2))){
const ends = lnkEnds().filter(x => !used.has(x)), a = ends[Math.floor(Math.random() * ends.length)];
if(a != null){ g.chain.push([a, -2]); g.say += " Nobody well known is left from " + lnkName(cur) + ": the chain goes on from " + lnkName(a) + "."; }
}
render();
}
function lnkChainFinish(){
const g = LK; clearInterval(LNK_TICK);
const win = g.names.findIndex((_, i) => !g.out.includes(i));
const s = linkStore(); s.runs.chain = (s.runs.chain | 0) + 1; linkSave(s);
if(g.xn) try{ playLog({ game: "link", xp: g.xp, score: g.score[0], result: win === 0 ? "W" : "L", label: "Chain · " + (win >= 0 ? g.names[win] + " wins" : "all out") }); }catch(e){}
try{ tlmEvent("link_done", { m: "chain", n: g.names.length, len: g.chain.length }); }catch(e){}
LKD = Object.assign({}, g, { win }); bdKeep(LNK_KEEP, null);
soloWipe(() => { LK = null; LINK_VIEW = "done"; });
try{ celebrate(3, { type: "matchWon" }); }catch(e){}
}
const lnkMan = (i, cls) => '<div class="lkman' + (cls ? " " + cls : "") + '"><b>' + esc(lnkName(i)) + '</b><small>' + lnkFlag(i) + (LNK.pack.y(i) ? "Born " + LNK.pack.y(i) : "") + '</small></div>';
function lnkChainHTML(ch, o){
o = o || {};
return '<ol class="lkchain' + (o.cls ? " " + o.cls : "") + '"' + (o.label ? ' aria-label="' + esc(o.label) + '"' : "") + '>' + ch.map(([i, si], k) =>
'<li class="' + (k === ch.length - 1 && o.now ? "now" : "") + (o.end === i ? " end" : "") + '">' + (si >= 0 ? '<i>' + esc(lnkSquad(si)) + '</i>' : si === -2 ? '<i>a fresh start</i>' : "") +
'<b>' + esc(lnkName(i)) + '</b></li>').join("") + '</ol>';
}
const lnkLives = n => '<span class="lklives" role="img" aria-label="' + n + (n === 1 ? " life" : " lives") + ' left">' + Array.from({ length: LNK_LIVES }, (_, k) => '<i class="' + (k < n ? "on" : "") + '"></i>').join("") + '</span>';
function lnkAskHTML(q){
return '<div class="lkask"><label class="lkq" for="lksearch">' + q + '</label>' +
'<input id="lksearch" class="lkinput" type="search" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="go" placeholder="Type a player" aria-describedby="lkhelp" ' +
'oninput="lnkType(this.value)" onkeydown="if(event.key===&quot;Enter&quot;){event.preventDefault();lnkEnter();}">' +
'<div id="lksugg" class="lksugg" role="listbox" aria-label="Players"></div><small id="lkhelp" class="lkhelp">Pick him from the list.</small></div>';
}
let LNK_SUGG = [];
function lnkType(v){
const box = document.getElementById("lksugg"), help = document.getElementById("lkhelp");
if(!box || !LNK.pack) return;
LNK_SUGG = String(v || "").trim().length >= 2 ? lnkSearch(v, 6) : [];
box.innerHTML = LNK_SUGG.map(i => '<button role="option" class="lkopt" onclick="lnkPick(' + i + ')"><b>' + esc(lnkName(i)) + '</b><small>' + lnkFlag(i) + (LNK.pack.y(i) || "") + '</small></button>').join("");
if(help) help.textContent = String(v || "").trim().length >= 2 && !LNK_SUGG.length ? "Not in Link's squads: the top five leagues since 1996-97, every World Cup and Euro." : "Pick him from the list.";
}
function lnkEnter(){ if(LNK_SUGG.length) lnkPick(LNK_SUGG[0]); }
function lnkPick(i){
LNK_SUGG = [];
if(!LK) return;
LK.touched = true;
if(LK.kind === "chain") return lnkChainGive(i);
lnkGive(i);
}
function lnkPickHTML(){
const s = linkStore(), P = LNK.pack, t = P ? lnkToday() : null, done = lnkDayDone();
const today = !P ? b4Card('<p class="lklead">One moment, the squads are coming.</p>')
: t ? '<button class="lkday" onclick="' + (done ? "lnkDayShow()" : "lnkStart('daily')") + '"><span class="m"><small>Today’s Link · par ' + t.par + '</small><b>' + esc(lnkName(t.a)) + ' <i aria-hidden="true">›</i> ' + esc(lnkName(t.b)) + '</b>' +
'<em>' + (done ? (done.ok ? "Linked in " + done.m + ", par " + done.par : "Not this time") + " · see it again" : "One go a day, the same for everyone") + '</em></span></button>'
: b4Card('<p class="lklead">' + (dayKey() < (LNK.daily.start || LNK_START) ? "Today’s Link starts on 1 January: one pair a day, the same for everyone." : "No Link for today.") + '</p>');
const card = l => { const best = s.best[l[0]] | 0, runs = s.runs[l[0]] | 0;
return '<button class="lklvl" onclick="lnkStart(\'run\',\'' + l[0] + '\')"><span class="m"><b>' + l[1] + '</b><small>' + esc(l[2]) + '</small></span><span class="r"><b>' + (runs ? best : "–") + '</b><small>Best</small></span></button>'; };
const cpu = s.cpu && LNK_CPU[s.cpu] ? s.cpu : "easy";
return b4Page({ title: "Link", ctx: "Team-mate to team-mate", back: "lnkClose()", cls: "lkpage lk-pick", rules: "link", body:
'<p class="lklead">Two players. Name a team-mate of the last man, then one of his, until you reach the other one.</p>' + today +
'<div class="b6hdr">Play a run</div>' + LNK_LEVELS.map(card).join("") +
'<div class="b6hdr">Against the computer</div><div class="cpseg" role="group" aria-label="The computer">' + Object.entries(LNK_CPU).map(([k, c]) =>
'<button aria-pressed="' + (cpu === k) + '" onclick="lnkSetCpu(\'' + k + '\')">' + c.name.replace("The ", "") + '</button>').join("") + '</div>' +
'<p class="lknote">A race on the same pair, a name each in turn. First to two pairs wins.' + (s.runs.cpu ? " You’ve won " + (s.wins | 0) + " of " + s.runs.cpu + "." : "") + '</p>' +
b4Btn("Kick off v " + LNK_CPU[cpu].name, "lnkStartCpu('" + cpu + "')", "dark") +
'<div class="b6hdr">Chain, with friends</div><p class="lknote">Two to six on one phone. A team-mate of the last man each, fifteen seconds a turn: wrong, a repeat or the clock, and you’re out.</p>' +
b4Btn("Set up a Chain", "lnkChainSetup()", "dark") });
}
function lnkSetCpu(k){ audio(); const s = linkStore(); s.cpu = k; linkSave(s); render(); }
function lnkChainSetup(){ audio(); LINK_VIEW = "chainset"; render(); try{ window.scrollTo(0, 0); }catch(e){} }
function lnkChainSetHTML(){
const names = lnkPartyNames(), raw = partyRaw().names || [];
return b4Page({ title: "Link", ctx: "Chain, with friends", back: "lnkBack()", cls: "lkpage lk-chainset", rules: "link", body:
b4Q("Keep the chain going", "A team-mate of the last man, fifteen seconds each. Wrong, a man already in it or the clock, and you’re out. The last one in wins.") +
'<div class="b6hdr">How many</div><div class="cpseg" role="group" aria-label="How many players">' +
[2, 3, 4, 5, 6].map(n => '<button aria-pressed="' + (names.length === n) + '" onclick="lnkPartyCount(' + n + ')">' + n + '</button>').join("") + '</div>' +
'<div class="partynames">' + names.map((n, i) => '<input id="lkn' + i + '" class="partyname" maxlength="16" autocomplete="off" placeholder="Player ' + (i + 1) + '" aria-label="Player ' + (i + 1) + '" value="' +
esc(String(raw[i] || "")) + '" oninput="setPartyName(' + i + ',this.value)">').join("") + '</div>' +
'<p class="lknote">Player 1 plays on this phone’s account: only their names give XP.</p>' +
goOn(b4Btn("Kick off " + ico("play"), "lnkChainStart()", "gold")) });
}
function lnkRunHTML(){
const g = LK;
if(g.kind === "cpu") return lnkCpuHTML();
const left = g.par + LNK_EXTRA - g.moves, cur = lnkCur();
const ctx = g.kind === "daily" ? "Today’s Link · par " + g.par : lnkLevelName(g.level) + " · " + g.linked + (g.linked === 1 ? " link" : " links") + " · par " + g.par;
const over = g.over ? '<div class="lkover ' + (g.over.ok ? "ok" : "no") + '" role="status">' + b4Q(g.over.ok ? (g.over.moves <= g.par ? "Linked, on par" : "Linked in " + g.over.moves) : "Not this one", g.over.ok ? "" : "The shortest way:") +
(g.over.ok ? "" : lnkChainHTML([[g.a, -1]].concat(g.over.way), { cls: "way" })) + goOn(b4Btn("Next pair ›", "lnkNextPair()", "gold")) + '</div>' : "";
return b4Page({ title: "Link", ctx, back: "lnkAskLeave()", leave: "lnkAskLeave()", cls: "lkpage lk-run", body:
'<span hidden data-lkk="' + lnkKeyOf() + '"></span>' +
'<div class="lkends">' + lnkMan(g.a, "from") + '<span class="lkto" aria-hidden="true">›</span>' + lnkMan(g.b, "to") + '</div>' +
'<div class="lkbar">' + lnkLives(g.lives) + '<span class="lkmoves">' + (g.over ? "" : left + (left === 1 ? " move" : " moves") + " left") + '</span></div>' +
lnkChainHTML(g.chain, { now: !g.over, end: g.b, label: "Your chain" }) +
(g.over ? over : lnkAskHTML("Name a team-mate of <b>" + esc(lnkName(cur)) + "</b>") +
'<div class="lksay" role="status">' + esc(g.say || "") + '</div>' +
'<div class="lkacts">' + b4Btn("Hint · a move", "lnkHint()", "dark") + b4Btn("Give up", "lnkAskGiveUp()", "quiet") + '</div>') });
}
function lnkCpuHTML(){
const g = LK, C = LNK_CPU[g.cpu] || LNK_CPU.medium, mine = g.mine[g.mine.length - 1][0];
const score = '<div class="lkscore" aria-label="You ' + g.won[0] + ', ' + esc(C.name) + ' ' + g.won[1] + '"><span>You <b>' + g.won[0] + '</b></span><span><b>' + g.won[1] + '</b> ' + esc(C.name) + '</span></div>';
const over = g.over ? '<div class="lkover" role="status">' + b4Q(esc(g.say), "") + '<div class="b6hdr">The shortest way</div>' + lnkChainHTML([[g.a, -1]].concat(g.rounds[g.rounds.length - 1].way), { cls: "way" }) + goOn(b4Btn("Next pair ›", "lnkCpuNext()", "gold")) + '</div>' : "";
return b4Page({ title: "Link", ctx: "Pair " + (g.rounds.length + (g.over ? 0 : 1)) + " · v " + C.name, back: "lnkAskLeave()", leave: "lnkAskLeave()", cls: "lkpage lk-run lk-cpu", body:
'<span hidden data-lkk="' + lnkKeyOf() + '"></span>' + score +
'<div class="lkends">' + lnkMan(g.a, "from") + '<span class="lkto" aria-hidden="true">›</span>' + lnkMan(g.b, "to") + '</div>' +
'<div class="lkduo"><div><small>You</small>' + lnkChainHTML(g.mine, { now: g.turn === 0 && !g.over, end: g.b, label: "Your chain" }) + '</div>' +
'<div><small>' + esc(C.name) + '</small>' + lnkChainHTML(g.theirs, { now: g.turn === 1 && !g.over, end: g.b, label: C.name + "’s chain" }) + '</div></div>' +
(g.over ? over : g.turn === 0 ? lnkAskHTML("Your turn: a team-mate of <b>" + esc(lnkName(mine)) + "</b>") + '<div class="lksay" role="status">' + esc(g.say || "") + '</div>' +
'<div class="lkacts">' + b4Btn("Pass", "lnkCpuPass()", "quiet") + '</div>'
: '<div class="lksay lkthink" role="status">' + esc(g.say ? g.say + " " : "") + esc(C.name) + ' is thinking…</div>') });
}
function lnkChainHTMLPage(){
const g = LK, cur = g.chain[g.chain.length - 1][0], who = g.names[g.turn];
const seats = '<div class="partyscores" role="list" aria-label="Players">' + g.names.map((n, i) => '<span role="listitem" class="' + (i === g.turn ? "on" : "") + (g.out.includes(i) ? " out" : "") + '"' + (i === g.turn ? ' aria-current="true"' : "") + '><b>' + esc(n) + '</b>' + g.score[i] + '</span>').join("") + '</div>';
const tail = g.chain.slice(-4);
return b4Page({ title: "Link", ctx: "Chain · " + g.chain.length + (g.chain.length === 1 ? " man" : " men"), back: "lnkAskLeave()", leave: "lnkAskLeave()", cls: "lkpage lk-run lk-chain", body:
'<span hidden data-lkk="' + lnkKeyOf() + '"></span>' + seats +
(g.chain.length > 4 ? '<p class="lknote">… ' + (g.chain.length - 4) + ' before</p>' : "") + lnkChainHTML(tail, { now: true }) +
(g.ready ? '<div class="lkclock" role="timer" aria-label="Seconds left"><i style="width:' + (g.left / LNK_CLOCK * 100) + '%"></i><b>' + g.left + '</b></div>' + lnkAskHTML(esc(who) + ", a team-mate of <b>" + esc(lnkName(cur)) + "</b>")
: '<div class="lksay" role="status">' + esc(g.say || "") + '</div>' + goOn(b4Btn(esc(who) + ", you’re up · Go", "lnkChainGo()", "gold"))) });
}
function lnkDoneHTML(){
const D = LKD;
if(D.kind === "chain") return lnkChainDoneHTML();
if(D.kind === "cpu") return lnkCpuDoneHTML();
const last = D.pairs[D.pairs.length - 1], s = linkStore();
if(D.kind === "daily"){
const head = last.ok ? (last.moves < D.par ? "Under par" : last.moves === D.par ? "On par" : "Linked") : "Not this time";
const sub = last.ok ? "Linked in " + last.moves + (last.hints ? " (" + last.hints + (last.hints === 1 ? " hint" : " hints") + ")" : "") + ", par " + D.par + "." : "Here is the shortest way.";
return b4Page({ title: "Link", ctx: "Today’s Link · par " + D.par, back: "lnkBack()", cls: "lkpage lk-done", body:
b4Q(head, esc(sub)) + xpLineHTML(D.xp) +
'<div class="lkends">' + lnkMan(D.a, "from") + '<span class="lkto" aria-hidden="true">›</span>' + lnkMan(D.b, "to") + '</div>' +
(last.chain ? '<div class="b6hdr">Your chain</div>' + lnkChainHTML(last.chain, { end: D.b }) : "") +
'<div class="b6hdr">' + (last.ok ? "A shortest way" : "The shortest way") + '</div>' + lnkChainHTML([[D.a, -1]].concat(last.way), { cls: "way", end: D.b }) +
'<div class="lkrow">' + b4Btn("Share", "lnkShare()", "gold") + b4Btn("Play a run", "lnkBack()", "dark") + '</div>' + b4Btn("Home", "lnkClose()", "quiet") });
}
const best = s.best[D.level] | 0;
return b4Page({ title: "Link", ctx: lnkLevelName(D.level), back: "lnkBack()", cls: "lkpage lk-done", body:
'<div class="lkstat"><span><b>' + D.linked + '</b>' + (D.linked === 1 ? "link" : "links") + '</span><span><b>' + (D.onpar | 0) + '</b>on par</span>' + (D.best ? '<span class="g nb"><b>New</b>best</span>' : '<span class="g"><b>' + best + '</b>best</span>') + '</div>' +
xpLineHTML(D.xp) + b4Q(esc(lnkName(last.a)) + " › " + esc(lnkName(last.b)), last.ok ? "Linked" : "The shortest way:") +
lnkChainHTML(last.ok ? last.chain : [[last.a, -1]].concat(last.way), { cls: last.ok ? "" : "way", end: last.b }) +
'<div class="lkrow">' + b4Btn("Go again", "lnkStart('run','" + D.level + "')", "gold") + b4Btn("Share", "lnkShare()", "dark") + '</div>' +
'<div class="lkrow">' + b4Btn("Change level", "lnkBack()", "quiet") + b4Btn("Home", "lnkClose()", "quiet") + '</div>' });
}
function lnkCpuDoneHTML(){
const D = LKD, C = LNK_CPU[D.cpu] || LNK_CPU.medium, head = D.res === "W" ? "You win" : D.res === "L" ? C.name + " wins" : "All square";
return b4Page({ title: "Link", ctx: "Full time · v " + C.name, back: "lnkBack()", cls: "lkpage lk-done", body:
b4Q(head, D.won[0] + "–" + D.won[1] + " in pairs.") + xpLineHTML(D.xp) +
D.rounds.map((r, k) => '<div class="b6hdr">Pair ' + (k + 1) + ': ' + (r.who === 0 ? "yours" : r.who === 1 ? esc(C.name) + "’s" : "nobody’s") + '</div>' + lnkChainHTML(r.who === 0 ? r.mine : r.who === 1 ? r.theirs : [[r.a, -1]].concat(r.way), { cls: r.who === 0 ? "" : "way", end: r.b })).join("") +
'<div class="lkrow">' + b4Btn("Play again", "lnkStartCpu('" + D.cpu + "')", "gold") + b4Btn("Share", "lnkShare()", "dark") + '</div>' + b4Btn("Home", "lnkClose()", "quiet") });
}
function lnkChainDoneHTML(){
const D = LKD, head = D.win >= 0 ? esc(D.names[D.win]) + " wins" : "All out";
const order = D.names.map((_, i) => i).sort((a, b) => (b === D.win) - (a === D.win) || D.score[b] - D.score[a] || a - b);
const table = stdHTML({ label: "Full time", head: "Player", rank: true, crest: false, fit: true, cls: "lkft",
cols: [{ k: "s", h: "Names", b: true, a: "names" }], rows: order.map((i, k) => ({ pos: k + 1, name: esc(D.names[i]), vals: { s: D.score[i] }, me: i === 0 })) });
return b4Page({ title: "Link", ctx: "Full time · Chain", back: "lnkBack()", cls: "lkpage lk-done", body:
b4Q(head, "A chain of " + D.chain.length + " men.") + (xpLineHTML(D.xp, D.names[0]) || "") + table +
'<div class="b6hdr">The chain</div>' + lnkChainHTML(D.chain, {}) +
'<div class="lkrow">' + b4Btn("Play again", "lnkChainStart()", "gold") + b4Btn("Share", "lnkShare()", "dark") + '</div>' + b4Btn("Home", "lnkClose()", "quiet") });
}
function lnkDayShow(){
audio();
const t = lnkToday(), d = lnkDayDone(); if(!t || !d) return;
const way = lnkNiceWay(t.a, t.b) || [];
LKD = { kind: "daily", a: t.a, b: t.b, par: t.par, day: t.day, dayN: t.n, xp: 0, pairs: [{ a: t.a, b: t.b, par: t.par, ok: !!d.ok, moves: d.m, hints: d.h, chain: d.b === LNK.pack.built && Array.isArray(d.c) ? d.c : null, way }] };
LINK_VIEW = "done"; render(); try{ window.scrollTo(0, 0); }catch(e){}
}
function lnkShareText(D){
if(D.kind === "daily"){ const p = D.pairs[0];
return "BALL · Today’s Link #" + D.dayN + "\n" + lnkName(D.a) + " › " + lnkName(D.b) + "\n" + (p.ok ? "Linked in " + p.moves + ", par " + D.par : "Not this time, par " + D.par) +
"\n" + ballDare("link", null); }
if(D.kind === "cpu") return "BALL · Link v " + (LNK_CPU[D.cpu] || LNK_CPU.medium).name + ": " + D.won[0] + "–" + D.won[1] + "\nTeam-mate to team-mate, first to the other man.\n" + ballDare("link", null);
if(D.kind === "chain") return "BALL · Link, Chain: " + (D.win >= 0 ? D.names[D.win] + " wins" : "all out") + ", " + D.chain.length + " men long\nA team-mate of the last man, or you're out.\n" + ballDare("link", null);
return "BALL · Link, " + lnkLevelName(D.level) + "\n" + D.linked + (D.linked === 1 ? " pair" : " pairs") + " linked, team-mate to team-mate\n" + ballDare("link", D.linked);
}
function lnkShare(){ if(!LKD) return; ballShareSend(lnkShareText(LKD), "link"); }
function lnkAskLeave(){
audio();
if(!LK) return lnkBack();
const what = LK.kind === "daily" ? "Today’s Link is kept: open Link again to carry on." : LK.kind === "chain" ? "The chain ends here." : LK.kind === "cpu" ? "The match ends here." : "Your run ends here: " + LK.linked + (LK.linked === 1 ? " link." : " links.");
sheet('<h2>Leave?</h2><p>' + what + '</p><button class="b4btn gold" onclick="closeSheet()">Keep going</button><button class="b4btn quiet" onclick="lnkLeave()">Leave</button>');
}
function lnkLeave(){
audio(); closeSheet(); clearTimeout(LNK_TIMER); clearInterval(LNK_TICK);
if(!LK) return lnkBack();
if(LK.kind === "daily"){ LK = null; LINK_VIEW = "pick"; render(); return; }
if(LK.kind === "run" && LK.xn){ LK.pairs.push({ a: LK.a, b: LK.b, par: LK.par, chain: LK.chain.slice(), ok: false, moves: LK.moves, hints: LK.hints, way: lnkNiceWay(LK.a, LK.b) || [], why: "left" }); return lnkFinish(); }
bdKeep(LNK_KEEP, null); LK = null; LINK_VIEW = "pick"; render();
}
function lnkClose(){
clearTimeout(LNK_TIMER); clearInterval(LNK_TICK);
LINK_VIEW = null; LK = null; LKD = null;
render();
try{ feelScrollBack("home"); }catch(e){}
}
function lnkBack(){ audio(); clearInterval(LNK_TICK); if(LINK_VIEW === "done" || LINK_VIEW === "chainset"){ LKD = null; LINK_VIEW = "pick"; render(); return; } lnkClose(); }
function lnkKept(){ const k = bdKept(LNK_KEEP); return k && LNK.pack && k.built === LNK.pack.built && (k.kind !== "daily" || k.day === dayKey()) ? k : null; }
function lnkCarry(){ audio(); const k = lnkKept(); if(!k) return render(); LK = k; LK.lock = !!k.over; LK.ready = false; LINK_VIEW = k.kind === "chain" ? "chain" : "run"; render(); if(LK.kind === "cpu" && LK.turn === 1 && !LK.over) lnkCpuSoon(); }
function lnkFresh(){ audio(); bdKeep(LNK_KEEP, null); LINK_VIEW = "pick"; render(); }
const lnkKeyOf = () => LK ? [LK.kind, LK.a, LK.b, (LK.chain || LK.mine || []).length, (LK.theirs || []).length, LK.turn, LK.lives, LK.moves, !!LK.over, !!LK.ready, LK.say].join(".") : "";
function lnkDrawRun(){ render(); }
function lnkRender(st){
if(!LNK.pack){
if(LNK.fail) return modFailPage(st, { title: "Link", back: "lnkClose()", cls: "lkpage", retry: "LNK.fail=false;render()" });
lnkLoad().then(() => { if(LINK_VIEW) render(); }, () => { if(LINK_VIEW) render(); });
st.innerHTML = b4Page({ title: "Link", ctx: "One moment", back: "lnkClose()", cls: "lkpage", kick: "link" });
return;
}
if((LINK_VIEW === "run" || LINK_VIEW === "chain") && LK){ try{ if(st.querySelector("[data-lkk='" + CSS.escape(lnkKeyOf()) + "']")){ b6Paper(true); return; } }catch(e){} }
if(LINK_VIEW === "pick" && !LK){ const k = LINK_ASK ? lnkKept() : null; LINK_ASK = false; if(k){
st.innerHTML = bdKeptPage("Link", "lkpage", k.kind === "daily" ? "Today’s Link, " + lnkName(k.a) + " to " + lnkName(k.b) + "." : k.kind === "chain" ? "A Chain with " + k.names.length + " of you." : k.kind === "cpu" ? "Your match v " + (LNK_CPU[k.cpu] || LNK_CPU.medium).name + "." : "Your " + lnkLevelName(k.level) + " run: " + k.linked + (k.linked === 1 ? " link." : " links."), "lnkCarry()", "lnkFresh()", "lnkClose()");
return; } }
if((LINK_VIEW === "run" || LINK_VIEW === "chain") && !LK) LINK_VIEW = "pick";
if(LINK_VIEW === "done" && !LKD) LINK_VIEW = "pick";
st.innerHTML = LINK_VIEW === "run" ? lnkRunHTML() : LINK_VIEW === "chain" ? lnkChainHTMLPage() : LINK_VIEW === "done" ? lnkDoneHTML() : LINK_VIEW === "chainset" ? lnkChainSetHTML() : lnkPickHTML();
if(LK && (LINK_VIEW === "run" || LINK_VIEW === "chain")) bdKeep(LNK_KEEP, LK);
if(LK && LK.touched && !LK.over && (LK.kind !== "chain" || LK.ready) && (LK.kind !== "cpu" || LK.turn === 0)) try{ const el = document.getElementById("lksearch"); if(el) el.focus({ preventScroll: true }); }catch(e){}
}

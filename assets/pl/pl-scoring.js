(function(root){
"use strict";
const RULES = Object.freeze({ result: 2, diff: 1, exact: 2, crowd: 1, crowd_cut: 0.2, crowd_min: 200, armband: 2 });
const RULES_DARTS = Object.freeze({ result: 2, near: 1, exact: 2, crowd: 1, crowd_cut: 0.2, crowd_min: 200, armband: 2,
first_to: Object.freeze({ R1: 3, R2: 3, R3: 4, R4: 4, QF: 5, SF: 6, F: 7 }) });
const FLAG = Object.freeze({ RESULT: 1, DIFF: 2, EXACT: 4, CROWD: 8 });
const rulesOf = R => Object.assign({}, RULES, R || {});
const sgn = n => n > 0 ? 1 : n < 0 ? -1 : 0;
const isGoals = n => Number.isInteger(n) && n >= 0;
function crowdWin(crowd, fh, fa, R){
R = rulesOf(R);
if(!crowd || !isGoals(fh) || !isGoals(fa) || fh === fa) return false;
const n = crowd.n | 0;
if(n < R.crowd_min || n <= 0) return false;
const side = (fh > fa ? crowd.h : crowd.a) | 0;
return side / n < R.crowd_cut;
}
function points(ch, ca, fh, fa, R, crowd){
R = rulesOf(R);
if(![ch, ca, fh, fa].every(isGoals)) return { pts: 0, flags: 0 };
if(sgn(ch - ca) !== sgn(fh - fa)) return { pts: 0, flags: 0 };
let pts = R.result, flags = FLAG.RESULT;
if(ch - ca === fh - fa){ pts += R.diff; flags |= FLAG.DIFF; }
if(ch === fh && ca === fa){ pts += R.exact; flags |= FLAG.EXACT; }
const brave = typeof crowd === "boolean" ? crowd : crowdWin(crowd, fh, fa, R);
if(fh !== fa && brave){ pts += R.crowd; flags |= FLAG.CROWD; }
return { pts, flags };
}
function pointsDarts(ch, ca, fh, fa, R, crowd){
R = Object.assign({}, RULES_DARTS, R || {});
if(![ch, ca, fh, fa].every(isGoals)) return { pts: 0, flags: 0 };
if(ch === ca || fh === fa || sgn(ch - ca) !== sgn(fh - fa)) return { pts: 0, flags: 0 };
let pts = R.result, flags = FLAG.RESULT;
if(Math.abs((ch - ca) - (fh - fa)) <= 1){ pts += R.near; flags |= FLAG.DIFF; }
if(ch === fh && ca === fa){ pts += R.exact; flags |= FLAG.EXACT; }
const brave = typeof crowd === "boolean" ? crowd : crowdWin(crowd, fh, fa, R);
if(brave){ pts += R.crowd; flags |= FLAG.CROWD; }
return { pts, flags };
}
const validDarts = (a, b, firstTo) => isGoals(a) && isGoals(b) && Number.isInteger(firstTo) && Math.max(a, b) === firstTo && Math.min(a, b) < firstTo;
const pointsOf = (sport, ch, ca, fh, fa, R, crowd) => sport === "darts" ? pointsDarts(ch, ca, fh, fa, R, crowd) : points(ch, ca, fh, fa, R, crowd);
function parts(flags, R, sport){
R = sport === "darts" ? Object.assign({}, RULES_DARTS, R || {}) : rulesOf(R);
const out = [];
if(flags & FLAG.RESULT) out.push(["result", R.result]);
if(flags & FLAG.DIFF) out.push(sport === "darts" ? ["near", R.near] : ["diff", R.diff]);
if(flags & FLAG.EXACT) out.push(["exact", R.exact]);
if(flags & FLAG.CROWD) out.push(["crowd", R.crowd]);
return out;
}
function card(fixtures, calls, armband, R){
R = rulesOf(R);
const out = { pts: 0, exact: 0, results: 0, crowd: 0, played: 0, called: 0, by: {} };
for(const f of fixtures || []){
if(f.out) continue;
const c = calls && calls[f.id];
if(!c) continue;
out.called++;
if(f.void || !Array.isArray(f.ft) || !isGoals(f.ft[0]) || !isGoals(f.ft[1])) continue;
const p = pointsOf(f.sport, c[0], c[1], f.ft[0], f.ft[1], f.sport === "darts" ? Object.assign({}, RULES_DARTS, f.rules || {}) : R, f.crowd);
const arm = armband != null && String(armband) === String(f.id);
const pts = arm ? p.pts * R.armband : p.pts;
out.by[f.id] = { pts, flags: p.flags, armband: arm };
out.pts += pts; out.played++;
if(p.flags & FLAG.EXACT) out.exact++;
if(p.flags & FLAG.RESULT) out.results++;
if(p.flags & FLAG.CROWD) out.crowd++;
}
return out;
}
function rank(rows){
const s = rows.slice().sort((a, b) => b.pts - a.pts || b.exact - a.exact || b.results - a.results);
let pos = 0;
s.forEach((r, i) => {
const p = s[i - 1];
if(!p || p.pts !== r.pts || p.exact !== r.exact || p.results !== r.results) pos = i + 1;
r.pos = pos;
});
return s;
}
function parity(R){
let s = "";
for(let ch = 0; ch < 8; ch++) for(let ca = 0; ca < 8; ca++) for(let fh = 0; fh < 8; fh++) for(let fa = 0; fa < 8; fa++)
for(const brave of [false, true]){
const p = points(ch, ca, fh, fa, R, brave);
s += String(p.pts) + p.flags.toString(16);
}
return s;
}
function parityDarts(R){
let s = "";
for(let ch = 0; ch < 8; ch++) for(let ca = 0; ca < 8; ca++) for(let fh = 0; fh < 8; fh++) for(let fa = 0; fa < 8; fa++)
for(const brave of [false, true]){
const p = pointsDarts(ch, ca, fh, fa, R, brave);
s += String(p.pts) + p.flags.toString(16);
}
return s;
}
const api = { RULES, RULES_DARTS, FLAG, rulesOf, crowdWin, points, pointsDarts, validDarts, pointsOf, parts, card, rank, parity, parityDarts };
if(typeof module !== "undefined" && module.exports) module.exports = api;
else root.PLScore = api;
})(typeof window !== "undefined" ? window : globalThis);

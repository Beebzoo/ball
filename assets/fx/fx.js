(function(){
"use strict";
var W = typeof window !== "undefined" ? window : this;
var D = typeof document !== "undefined" ? document : W.document;
var now = function(){ try{ return performance.now(); }catch(e){ return Date.now(); } };
var T = { right: 260, wrong: 280, count: 520, pop: 240, burst: 560, wipeIn: 170, wipeOut: 170, wipeLag: 34, streak: 420, celebrate: 1150 };
var E = { out: "cubic-bezier(.23,1,.32,1)", pop: "cubic-bezier(.34,1.32,.64,1)", inOut: "cubic-bezier(.77,0,.175,1)" };
var BASE = (function(){ try{ var s = D.currentScript && D.currentScript.src; return s ? s.replace(/[^\/]*$/, "") : "assets/fx/"; }catch(e){ return "assets/fx/"; } })();
var FX = { T: T, version: 1 };
var reduced = function(){ try{ return !!W.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } };
FX.ok = function(){
try{ if(D.hidden) return false; }catch(e){}
try{ if(typeof moOK === "function") return !!moOK(); }catch(e){}
if(reduced()) return false;
try{ var f = JSON.parse(localStorage.getItem("ball4-feel")) || {}; if(f.low === true) return false; }catch(e){}
return true;
};
var last = {}, keyAt = -1e9, keyRep = false;
try{ D.addEventListener("keydown", function(e){ keyAt = now(); keyRep = !!e.repeat; }, true); }catch(e){}
var typing = function(){ try{ var a = D.activeElement; return !!a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || !!a.isContentEditable); }catch(e){ return false; } };
function still(kind, gap, el){
if(!FX.ok() || typing() || (keyRep && now() - keyAt < 250)) return true;
var t = now(), was = el ? el["_fx" + kind] : last[kind];
if(t - (was || -1e9) < gap) return true;
if(el) el["_fx" + kind] = t; else last[kind] = t;
return false;
}
var $ = function(el){ try{ return typeof el === "string" ? D.querySelector(el) : el || null; }catch(e){ return null; } };
var live = function(el){ return !!el && el.isConnected !== false; };
function anim(el, kf, o){ try{ if(el && el.animate) return el.animate(kf, o); }catch(e){} return null; }
function gone(el, ms){ setTimeout(function(){ try{ el.remove(); }catch(e){} }, ms); }
function later(ms, f){ if(ms > 0 && !reduced()) return setTimeout(f, ms); f(); return 0; }
function mk(tag, cls, parent){ var e = D.createElement(tag); e.className = cls; try{ e.setAttribute("aria-hidden", "true"); }catch(x){} if(parent) parent.appendChild(e); return e; }
function inside(el, cls, life){
try{ if(W.getComputedStyle(el).position === "static") el.classList.add("fx-host"); }catch(e){}
var o = mk("span", "fx-ov " + cls, el); gone(o, life); return o;
}
var LAYER = null;
function layer(){ if(!LAYER || !live(LAYER)){ LAYER = mk("div", "fx-layer", D.body); } return LAYER; }
var BUZZ = { right: "correct", wrong: "wrong", tap: "tap", select: "select", streak: "lockIn", celebrate: "goal", lock: "lockIn" };
FX.haptic = function(kind){
var name = BUZZ[kind] || kind;
try{ if(typeof haptic === "function") return !!haptic(name); }catch(e){ return false; }
try{ var f = JSON.parse(localStorage.getItem("ball4-feel")) || {}; if(f.hap === false) return false;
var p = { correct: 18, wrong: [30, 40, 30], tap: 8, select: 12, lockIn: [20, 30, 45], goal: [40, 30, 70] }[name];
if(p != null && navigator.vibrate){ navigator.vibrate(p); return true; } }catch(e){}
return false;
};
FX.sound = function(kind, n){
try{
if(typeof sndOn === "function" && !sndOn()) return false;
if(typeof snd === "undefined" || !snd) return false;
var run = typeof fb !== "undefined" && fb ? fb.run || 1 : 1;
if(kind === "right") snd.chime(n || run);
else if(kind === "wrong") snd.fall();
else if(kind === "tap") snd.tap();
else if(kind === "tick") snd.tick();
else if(kind === "streak"){ snd.chime(5); setTimeout(function(){ snd.chime(8); }, 90); }
else if(kind === "celebrate"){ [3, 5, 8].forEach(function(k, i){ setTimeout(function(){ snd.chime(k); }, i * 110); }); }
else return false;
return true;
}catch(e){ return false; }
};
function verdict(ok, o){
if(o.sound === false) return;
try{ if(typeof fb !== "undefined" && fb){ if(ok) fb.correct(null, o.inARow); else fb.wrong(null, null); return; } }catch(e){}
FX.sound(ok ? "right" : "wrong"); FX.haptic(ok ? "right" : "wrong");
}
FX.right = function(el, o){
o = o || {}; el = $(el);
var go = !!el && !still("verdict", 200, el);
return later(o.delay | 0, function(){
verdict(true, o);
if(!go || !live(el)) return;
anim(el, [{ transform: "none" }, { transform: "translateY(-3px) scale(1.02)", offset: .35 }, { transform: "none" }], { duration: T.right, easing: E.out });
var bar = mk("i", "", inside(el, "fx-sweep", T.right + 160));
anim(bar, [{ transform: "translateX(-110%) skewX(-16deg)", opacity: 0 }, { opacity: .5, offset: .3 }, { transform: "translateX(320%) skewX(-16deg)", opacity: 0 }], { duration: T.right + 100, easing: E.out, fill: "both" });
});
};
FX.wrong = function(el, o){
o = o || {}; el = $(el);
var go = !!el && !still("verdict", 200, el);
return later(o.delay | 0, function(){
verdict(false, o);
if(!go || !live(el)) return;
anim(el, [{ transform: "none" }, { transform: "translateX(-6px)", offset: .2 }, { transform: "translateX(5px)", offset: .45 }, { transform: "translateX(-2px)", offset: .7 }, { transform: "none" }], { duration: T.wrong, easing: E.out });
anim(inside(el, "fx-edge", 640), [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 0 }], { duration: 600, easing: E.out, fill: "both" });
});
};
FX.count = function(el, from, to, o){
o = o || {}; el = $(el);
var fmt = o.format || function(v){ return (o.prefix || "") + Math.round(v).toLocaleString("en-GB") + (o.suffix || ""); };
var h = { done: false, finish: function(){ if(h.done) return; h.done = true; set(to); } };
function set(v){ try{ el.textContent = fmt(v); }catch(e){} }
if(!el) { h.done = true; return h; }
if(el._fxCount) el._fxCount.finish();
el._fxCount = h;
try{ el.classList.add("fx-num"); }catch(e){}
if(!FX.ok() || from === to || typeof requestAnimationFrame !== "function"){ h.done = true; set(to); return h; }
var dur = o.duration || T.count, t0 = now() + (o.delay | 0);
set(from);
var step = function(t){
if(h.done || !live(el)) return;
var p = Math.max(0, Math.min(1, ((t || now()) - t0) / dur));
set(from + (to - from) * (1 - Math.pow(1 - p, 3)));
if(p < 1) return requestAnimationFrame(step);
h.done = true;
anim(el, [{ transform: "none" }, { transform: "scale(1.14)", offset: .4 }, { transform: "scale(.98)", offset: .75 }, { transform: "none" }], { duration: T.pop, easing: E.out });
};
requestAnimationFrame(step);
return h;
};
var SIZES = { s: [10, 40], m: [16, 66], l: [26, 100] };
FX.burst = function(x, y, o){
o = o || {};
if(still("burst", 150)) return null;
var L = layer(); if(!L || (L.children && L.children.length > 90)) return null;
var sz = SIZES[o.size] || SIZES.m, n = sz[0], far = sz[1], off = Math.random() * Math.PI;
for(var i = 0; i < n; i++){
var p = mk("i", "fx-bit fx-c" + (i % 5 + 1), L), a = off + i / n * Math.PI * 2 + (Math.random() - .5) * .35, d = far * (.6 + Math.random() * .5);
p.style.left = x + "px"; p.style.top = y + "px";
var r = "translate(-50%,-50%) rotate(" + (a * 180 / Math.PI).toFixed(1) + "deg) ";
anim(p, [{ transform: r + "translateX(4px) scaleX(.4)", opacity: 1 }, { transform: r + "translateX(" + d.toFixed(0) + "px) scaleX(1)", opacity: 1, offset: .6 },
{ transform: r + "translateX(" + (d * 1.15).toFixed(0) + "px) scaleX(.2)", opacity: 0 }], { duration: T.burst + Math.random() * 120, easing: E.out, fill: "both" });
gone(p, T.burst + 160);
}
return L;
};
FX.at = function(el){ el = $(el); if(!el || !el.getBoundingClientRect) return null; var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
var WIPE = null;
FX.busy = function(){ return !!WIPE; };
FX.wipe = function(next, o){
o = o || {};
if(WIPE) WIPE.end();
var run = function(){ try{ if(next) next(); }catch(e){ try{ console.error(e); }catch(x){} } };
if(!FX.ok() || !D.body){ run(); return null; }
var el = mk("div", "fx-wipe", D.body), bands = [], lag = [2, 1, 0, 1, 2].map(function(k){ return [0, 18, T.wipeLag][k]; });
for(var i = 0; i < 5; i++){ var b = mk("i", "fx-band fx-c" + (i + 1), el); b.style.top = i * 20 + "%"; bands.push(b); }
var w = WIPE = { ran: false, done: false, t: [] };
var cover = function(){ if(w.ran) return; w.ran = true; run(); };
w.end = function(){ if(w.done) return; w.done = true; w.t.forEach(clearTimeout); cover(); try{ el.remove(); }catch(e){} if(WIPE === w) WIPE = null; };
bands.forEach(function(b, i){ anim(b, [{ transform: "translateX(-101%)" }, { transform: "none" }], { duration: T.wipeIn, delay: lag[i], easing: E.out, fill: "both" }); });
var full = T.wipeIn + T.wipeLag;
w.t.push(setTimeout(function(){
cover();
bands.forEach(function(b, i){ anim(b, [{ transform: "none" }, { transform: "translateX(101%)" }], { duration: T.wipeOut, delay: lag[i], easing: E.inOut, fill: "both" }); });
w.t.push(setTimeout(w.end, T.wipeOut + T.wipeLag + 20));
}, full));
try{ el.addEventListener("pointerdown", w.end); }catch(e){}
return w;
};
FX.streak = function(el, n, of, o){
o = o || {}; el = $(el);
if(!el || still("streak", 250, el)) return null;
return later(o.delay | 0, function(){
if(!live(el)) return;
var segs = el.children || [], full = n >= of, lag = [0, 40, 72, 96, 112];
if(full){
for(var i = 0; i < segs.length; i++)
anim(inside(segs[i], "fx-seg fx-c" + (i % 5 + 1), T.streak + 200), [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: T.streak, delay: lag[i] || i * 20, easing: E.out, fill: "both" });
anim(el, [{ transform: "none" }, { transform: "scaleY(1.7)", offset: .3 }, { transform: "none" }], { duration: T.streak + 120, easing: E.out });
if(o.sound !== false){ FX.sound("streak"); FX.haptic("streak"); }
} else if(segs[n - 1]){
anim(inside(segs[n - 1], "fx-seg fx-c" + ((n - 1) % 5 + 1), 420), [{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 0 }], { duration: 360, easing: E.out, fill: "both" });
}
});
};
var CEL = null;
function onTap(x, y){
try{ if(!D.elementFromPoint) return false;
return [[0, 0], [-26, -26], [26, -26], [-26, 26], [26, 26]].some(function(p){ var e = D.elementFromPoint(x + p[0], y + p[1]);
return !!(e && e.closest && e.closest("button,a,input,select,textarea,[role=button],[onclick]")); }); }catch(e){ return false; }
}
FX.end = function(){ if(WIPE) WIPE.end(); if(CEL) CEL.end(); };
FX.celebrate = function(kind, o){
o = o || {};
var m = o.moment || null;
try{ if(!m && typeof celebrate === "function"){ m = celebrate(2, { type: "fx-" + kind }); if(!m) return null; } }catch(e){}
if(o.sound !== false){ FX.sound("celebrate"); FX.haptic("celebrate"); }
if(o.count) FX.count(o.count.el, o.count.from, o.count.to, o.count);
if(CEL) CEL.end();
if(!FX.ok()) return m || {};
var brief = !!(m && m.brief), at = $(o.at), vw = W.innerWidth || 390, vh = W.innerHeight || 800;
var r = at && at.getBoundingClientRect ? at.getBoundingClientRect() : { left: 0, width: vw, top: vh * .25, bottom: vh * .25 };
var x = r.left + r.width / 2, spot = [r.top - 36, r.bottom + 36].filter(function(y){ return y > 34 && y < vh - 34 && !onTap(x, y); })[0];
if(spot == null){ FX.burst(x, r.top + r.height / 2, { size: "s" }); return m || {}; }
var y = spot;
var L = layer(), box = mk("div", "fx-cel", L), mv = mk("div", "fx-mv", box), trail = mk("span", "fx-trail", mv);
for(var i = 0; i < 5; i++) mk("i", "fx-c" + (i + 1), trail);
var ball = mk("img", "fx-ball", mv); ball.alt = ""; ball.src = BASE + "../brand/ball-only.svg";
box.style.left = x + "px"; box.style.top = y + "px";
var life = Math.round(T.celebrate * (brief ? .71 : 1)), land = Math.round(life * (brief ? .37 : .365)), out = Math.round(life * .77);
anim(mv, [{ transform: "translateX(-110px)", opacity: 0 }, { opacity: 1, offset: .3 }, { transform: "none", opacity: 1 }], { duration: land, easing: E.out, fill: "both" });
anim(ball, [{ transform: "rotate(-300deg) scale(.7)" }, { transform: "none" }], { duration: land, easing: E.out, fill: "both" });
anim(trail, [{ transform: "scaleX(.2)" }, { transform: "scaleX(1.25)", offset: .6 }, { transform: "none" }], { duration: land + 120, easing: E.out, fill: "both" });
anim(box, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-10px) scale(.96)" }], { duration: life - out, delay: out, easing: E.out, fill: "both" });
var c = CEL = { t: [], done: false };
c.t.push(setTimeout(function(){ FX.burst(x, y, { size: brief ? "s" : kind === "perfect" ? "l" : "m" }); }, land - 20));
c.end = function(){ if(c.done) return; c.done = true; c.t.forEach(clearTimeout); try{ box.remove(); }catch(e){} if(CEL === c) CEL = null; };
c.t.push(setTimeout(c.end, life));
if(m && typeof m.skip === "function"){ var sk = m.skip; m.skip = function(){ c.end(); sk(); }; }
else { try{ D.addEventListener("pointerdown", c.end, { capture: true, once: true }); }catch(e){} }
return m || c;
};
try{ if(D.head && !D.querySelector('link[href$="fx/fx.css"]')){ var l = D.createElement("link"); l.rel = "stylesheet"; l.href = BASE + "fx.css"; D.head.appendChild(l); } }catch(e){}
W.fx = FX;
})();

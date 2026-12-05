/* THE QUESTION CLOCK, paused while nobody can see it. BALL hides DART's frame when you go back to BALL (D.hidden, set by
   its "hide" message in app.js), and the phone hides the whole page when you switch apps (document.hidden). Either way
   the clock stops where it is and goes on from there when DART is in sight again: 16.5 s out of sight used to come back
   as "Too late. Wrong." (audit 5 Dec 2026).
     const c = D.clock(ms, onEnd, { bar, tick })
       bar:  an element whose scaleX runs from 1 to 0 over the time (the clock's bar), paused with it
       tick: called with the whole seconds left whenever that number changes
     c.used()  ms on the clock so far, without the time out of sight (the Quiz scores on it)
     c.left()  ms still to go;  c.stop() freezes it for good (the bar stays where it is);  c.paused
   D.away() says whether DART is out of sight now; D.sight(f) calls f(away) on every change, and returns the way to stop. */
(function(D){
  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  D.away = () => !!D.hidden || (typeof document !== "undefined" && !!document.hidden);
  const fns = new Set();
  D.sight = f => { fns.add(f); return () => fns.delete(f); };
  let was = null;
  const tell = () => { const a = D.away(); if(a === was) return; was = a; fns.forEach(f => { try { f(a); } catch(e){ console.warn("sight", e); } }); };
  D.sight.tell = tell;
  if(typeof document !== "undefined" && document.addEventListener) document.addEventListener("visibilitychange", tell);

  D.clock = function(ms, onEnd, o){
    o = o || {};
    const bar = o.bar || null;
    let used = 0, from = 0, tm = null, iv = null, done = false, lastTick = null, off = null;
    const scale = () => Math.max(0, 1 - used / ms);
    const left = () => Math.max(0, ms - used - (from ? now() - from : 0));
    const tick = () => { if(!o.tick) return; const s = Math.ceil(left() / 1000 - 1e-6); if(s !== lastTick){ lastTick = s; o.tick(s); } };
    function run(){
      if(done || from) return;
      from = now();
      const rest = Math.max(0, ms - used);
      tm = setTimeout(fire, rest);
      if(o.tick) iv = setInterval(tick, 100);
      if(bar){
        bar.style.transition = "none"; bar.style.transform = "scaleX(" + scale().toFixed(4) + ")";
        void bar.offsetWidth;
        bar.style.transition = "transform " + (rest / 1000).toFixed(3) + "s linear"; bar.style.transform = "scaleX(0)";
      }
      tick();
    }
    function hold(){
      if(!from) return;
      used += now() - from; from = 0;
      clearTimeout(tm); clearInterval(iv); tm = iv = null;
      if(bar){ bar.style.transition = "none"; bar.style.transform = "scaleX(" + scale().toFixed(4) + ")"; }
    }
    function fire(){ if(done) return; hold(); used = ms; done = true; if(off) off(); tick(); onEnd && onEnd(); }
    const c = {
      used: () => Math.min(ms, used + (from ? now() - from : 0)),
      left,
      get paused(){ return !done && !from; },
      stop(){ if(done) return; hold(); done = true; if(off) off(); }
    };
    off = D.sight(a => { if(a) hold(); else run(); });
    if(!D.away()) run(); else if(bar){ bar.style.transition = "none"; bar.style.transform = "scaleX(1)"; }
    return c;
  };
})(window.DART);

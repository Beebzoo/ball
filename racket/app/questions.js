/* The question bank: every deck listed in _bank/questions/decks.json, rows with status "ok"
   only. Loaded once, the first time a screen asks for it. Rows are Dutch with an "en" block
   (same option order); in English the en block replaces the text. The wrong options are
   ordered closest first, so grade() can tell a near miss from a wild guess. */
(function(R){
  const BASE = "_bank/questions/";
  const NAMES = { regels: ["Rules", "Regels"], legendes: ["Legends", "Legendes"], nu: ["The tour now", "De tour nu"], slams: ["The majors", "De majors"], bijnamen: ["Nicknames", "Bijnamen"], nederland: ["Low Countries", "Lage Landen"],
    toernooien: ["Tournaments", "Toernooien"], materiaal: ["Gear & science", "Materiaal"], cultuur: ["Off court", "Naast de baan"], dubbel: ["Doubles", "Dubbelspel"] };
  const name = d => NAMES[d] ? R.T(NAMES[d][0], NAMES[d][1]) : d;
  let all = null, loading = null;

  function load(){
    if(all) return Promise.resolve(all);
    return loading = loading || fetch(BASE + "decks.json", { cache: "no-cache" }).then(r => r.json()).then(j => {
      const decks = Array.isArray(j) ? j : j.decks;
      return Promise.all(decks.map(d => fetch(BASE + d + ".jsonl", { cache: "no-cache" }).then(r => r.ok ? r.text() : "").then(t =>
        t.split("\n").map(l => { try { return l.trim() ? JSON.parse(l) : null; } catch(e){ return null; } })
          .filter(q => q && q.status === "ok" && q.q && q.a && Array.isArray(q.o) && q.o.length >= 3)
          .map(q => Object.assign(q, { deck: d })))));
    }).then(lists => (all = [].concat(...lists))).catch(e => { loading = null; throw e; });
  }
  /* rnd: any 0..1 dice (a seeded one for the dailies), Math.random by default */
  const shuffle = (a, rnd) => { a = a.slice(); rnd = typeof rnd === "function" ? rnd : Math.random; for(let i = a.length - 1; i > 0; i--){ const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* a row in the chosen language, with its four buttons shuffled (on the given dice: the dailies put them in the same
     order on every phone) */
  function local(q, rnd){
    const L = R.store.lang === "en" && q.en && q.en.q ? Object.assign({}, q, { q: q.en.q, a: q.en.a, o: q.en.o, sub: q.en.sub || "" }) : Object.assign({}, q);
    L.opts = shuffle([L.a].concat(L.o.slice(0, 3)), rnd);
    return L;
  }
  /* recently asked ids are kept so the next rounds don't repeat them */
  const SEEN = "racket.seen";
  const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN) || "[]"); } catch(e){ return []; } };
  /* rows the fun pass marked dull ("dull": true) stay out of every game until they're rewritten */
  const match = (q, deck, tier) => !q.dull && (deck === "all" || q.deck === deck) && (tier === "mix" || q.tier === tier);
  function pick(deck, tier, n){
    const pool = all.filter(q => match(q, deck, tier));
    const old = new Set(seen()), fresh = pool.filter(q => !old.has(q.id));
    const out = shuffle(fresh).slice(0, n);
    if(out.length < n) out.push(...shuffle(pool.filter(q => old.has(q.id))).slice(0, n - out.length));
    try { localStorage.setItem(SEEN, JSON.stringify(seen().concat(out.map(q => q.id)).slice(-Math.max(40, Math.floor(all.length * 0.7))))); } catch(e){}
    return out.map(q => local(q));
  }
  const count = (deck, tier) => all ? all.filter(q => match(q, deck, tier)).length : 0;
  /* 0 right, 1 close (o[0]), 2 off (o[1]), 3 wrong (o[2]) or no answer */
  const grade = (q, choice) => choice == null ? 3 : choice === q.a ? 0 : Math.min(3, 1 + Math.max(0, q.o.indexOf(choice)));

  /* the daily question: one hard question per date, the same on every phone. The hard rows (not the dull ones) stand in
     one fixed shuffled order, by a hash of their ids, and the days walk it from WALK0 on: day n takes the row at n in
     that order, or the next one along that none of the days before it had, so nothing comes back until the whole order
     has been played. A day only counts the rows added before it, so a new question never changes a day that has been. */
  const WALK0 = Date.UTC(2026, 11, 1), DAY = 864e5, RESEED = "racket-daily:";
  const dayNo = d => Math.round((Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - WALK0) / DAY);
  const dateOf = n => new Date(WALK0 + n * DAY).toISOString().slice(0, 10);
  const fnv = s => { let h = 2166136261; for(const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  /* seeded dice (mulberry32): the same numbers on every phone for the same seed */
  const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  let walk = null;
  function walkTo(n){
    if(!walk){
      let hard = all.filter(q => q.tier === "hard" && !q.dull);
      if(!hard.length) hard = all.filter(q => q.tier === "hard");
      const k = new Map(hard.map(q => [q.id, fnv(RESEED + q.id)]));
      walk = { order: hard.sort((a, b) => k.get(a.id) - k.get(b.id) || (a.id < b.id ? -1 : 1)), days: [] };
    }
    const W = walk;
    if(!W.order.length) return null;
    /* before the walk began: no memory, just the place in the order */
    if(n < 0){ const pool = W.order.filter(q => !q.added || q.added < dateOf(n)), L = pool.length || 1; return (pool.length ? pool : W.order)[((n % L) + L) % L]; }
    while(W.days.length <= n){
      const d = W.days.length, date = dateOf(d);
      let pool = W.order.filter(q => !q.added || q.added < date); if(!pool.length) pool = W.order;
      const L = pool.length, back = new Set(W.days.slice(Math.max(0, d - (L - 1))).map(q => q.id));
      let pick = pool[d % L];
      for(let j = 0; j < L; j++){ const q = pool[(d + j) % L]; if(!back.has(q.id)){ pick = q; break; } }
      W.days.push(pick);
    }
    return W.days[n];
  }
  function today(){ const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function daily(date){
    const q = walkTo(dayNo(date || today()));
    return q ? local(q) : null;
  }
  /* one row by its id, in the chosen language (a paused quiz, the daily you already played) */
  const byId = id => { const q = all && all.find(x => x.id === id); return q ? local(q) : null; };

  /* the rows every game may ask (loaded, not dull), as they are in the bank: Tiebreak of the day walks these on its own dice */
  const rows = () => all ? all.filter(q => !q.dull) : [];

  R.qs = { DECKS: Object.keys(NAMES), load, pick, count, name, shuffle, grade, daily, today, byId, dayNo, dateOf, fnv, rng, rows, local, get decks(){ return all ? Object.keys(NAMES).filter(d => all.some(q => q.deck === d)) : []; } };
})(window.RACKET);

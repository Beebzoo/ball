/* Everything RACKET remembers lives on this device, under "racket.*" in localStorage.
   A new phone starts with one player and no name: app.js asks for it once (needsName). Friends are
   added by hand (addPlayer) and share the phone (pass the phone); each has their own records. */
window.RACKET = window.RACKET || {};
/* Inside the BALL app RACKET runs in a frame, and BALL's sport switch says when it is out of sight (app.js). */
window.RACKET.EMBED = typeof window.parent !== "undefined" && window.parent !== window;
/* The question feedback on Me and the frame rate on the 3D report are for the people building RACKET, not for players: ?feedback=1 brings them up. */
window.RACKET.FEEDBACK = typeof location !== "undefined" && /[?&]feedback=1/.test(location.search);
(function(R){
  const KEY = "racket.v1", MAX = 6;
  const blank = () => ({ players: [""], me: 0, sound: true, lang: "en", court: "hard", rec: {}, log: [], daily: {} });
  let s, old = null;
  try { old = JSON.parse(localStorage.getItem(KEY) || "null"); s = Object.assign(blank(), old); } catch(e){ s = blank(); }
  if(!Array.isArray(s.players) || !s.players.length) s.players = [""];
  if(!s.players[s.me]) s.me = 0;
  if(!Array.isArray(s.log)) s.log = [];
  ["rec", "daily"].forEach(k => { if(!s[k] || typeof s[k] !== "object") s[k] = {}; });
  /* the umpire speaking out loud: off for a new player, a first match on a train stays quiet. A
     save from before this switch has been hearing the umpire, so it stays that way. */
  if(s.voice == null) s.voice = !!old && !!s.sound;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch(e){} };
  /* In BALL's frame its localStorage is ours too (same origin). */
  const ball = k => { if(!R.EMBED) return null; try { return localStorage.getItem(k); } catch(e){ return null; } };

  /* BRIDGE v2 (app/ball.js): inside a BALL that gives v2, the phone's first player IS BALL's player: the name, the
     language, the sound and the vibration are BALL's. players[0] stays here for RACKET on its own, untouched */
  const v2 = () => { try { return R.ball ? R.ball.v2 : null; } catch(e){ return null; } };
  const bname = () => { const u = v2(); return u && typeof u.name === "string" ? u.name.trim().slice(0, 20) : ""; };
  const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
  R.store = {
    get players(){ const p = s.players.slice(), b = bname(); if(b) p[0] = b; return p; },
    get me(){ return s.me; },
    get name(){ return this.players[s.me] || R.T("Player", "Speler"); },
    /* a new phone: the one name nobody has given yet. Inside BALL (v2): only when BALL has none either */
    get needsName(){ return s.players.length === 1 && !s.players[0] && !bname(); },
    /* inside BALL (v2): the name comes from BALL */
    get fromBall(){ return !!bname(); },
    /* the name this phone gave player 0 itself, for BALL when BALL has none (v2): not the "Player" a skipped name leaves */
    get ownName(){ const n = s.players[0] || ""; return same(n, "Player") || same(n, "Speler") ? "" : n; },
    /* the name BALL knows you by, to fill in: your club's username, else the name you gave for a room ("" outside BALL or if it has none) */
    get ballName(){
      /* BALL's bridge says it best (app/ball.js); else BALL's own storage, read the old way */
      let u = ""; try { const b = R.ball && R.ball.user(); u = b && b.name; } catch(e){}
      if(!u) try { u = ((JSON.parse(ball("ball4-fyc")) || {}).draft || {}).username; } catch(e){}
      const n = String(u || ball("ball4-mp-name") || "").replace(/_+/g, " ").trim();
      return (n.charAt(0).toUpperCase() + n.slice(1)).slice(0, 14).trim();
    },
    /* nothing plays out of sight: BALL hid the frame (R.hidden), or the phone went to another app */
    get sound(){ const u = v2(); return (u ? !!u.sound : s.sound) && !R.hidden && !(typeof document !== "undefined" && document.hidden); },
    /* a buzz on a tap: inside BALL (v2) BALL's Vibration switch; on its own it follows the sound, as it always has */
    get vibrate(){ const u = v2(); return u ? !!u.vibrate : !!s.sound; },
    /* the sound and the language are BALL's settings (v2): RACKET's own switches hide */
    get ballSettings(){ return !!v2(); },
    setMe(i){ s.me = i; save(); },
    rename(i, n){ s.players[i] = String(n).trim().slice(0, 14) || s.players[i]; save(); },
    /* a friend on this phone: returns their index, or -1 (no name, or the list is full). A name that's already here is that player */
    MAX,
    addPlayer(n){
      n = String(n).trim().slice(0, 14); if(!n) return -1;
      /* inside BALL (v2) player 0 is BALL's player: a friend typed with that name is refused, and player 0's old name
         on this phone is a friend's name like any other, never player 0 */
      const b = bname();
      if(b && (same(n, b) || same(n, b.slice(0, 14)))) return -1;
      const k = s.players.findIndex((p, i) => !(b && i === 0) && p.toLowerCase() === n.toLowerCase());
      if(k >= 0 || s.players.length >= MAX) return k;
      s.players.push(n); save(); return s.players.length - 1;
    },
    setSound(on){ s.sound = !!on; save(); },
    get voice(){ return !!s.voice; },
    setVoice(on){ s.voice = !!on; save(); },
    get lang(){ const u = v2(); if(u && (u.lang === "nl" || u.lang === "en")) return u.lang; return s.lang === "nl" ? "nl" : "en"; },
    setLang(l){ s.lang = l === "nl" ? "nl" : "en"; save(); },
    /* the colour of the app: hard (blue), clay (orange) or grass (green) */
    get court(){ return ["hard", "clay", "grass"].includes(s.court) ? s.court : "hard"; },
    setCourt(c){ s.court = c; save(); },
    /* records per player: rec[player][key] = { best, plays, last, when } */
    rec(p, key){ return ((s.rec[p] || {})[key]) || null; },
    /* returns true when this is a new best (p: the player, default whoever is playing) */
    result(key, score, p){
      if(p == null) p = s.me;
      const r = (s.rec[p] = s.rec[p] || {}), cur = r[key] || { best: 0, plays: 0 };
      const best = score > cur.best;
      r[key] = { best: Math.max(cur.best, score), plays: cur.plays + 1, last: score, when: Date.now() };
      save(); return best && cur.plays > 0;
    },
    /* the match log: { t, a, b (player index or "cpu:<id>"), w (0 = a won), line, surf, fmt, stats } */
    get log(){ return s.log.slice(); },
    addMatch(m){ s.log.push(Object.assign({ t: Date.now() }, m)); if(s.log.length > 300) s.log.splice(0, s.log.length - 300); save(); },
    /* the daily question: daily[date][player] = { ok, ms } */
    daily(date){ return s.daily[date] || {}; },
    setDaily(date, p, v){ (s.daily[date] = s.daily[date] || {})[p] = v; save(); },
    get dailyAll(){ return s.daily; }
  };
  /* FRIENDS' GAMES LEFT PART-WAY (round 7): Tiebreak Duel, the tennis grid's matches (a friend or the computer), One
     name each and Higher or Lower with friends, one of each kind, under racket.live { duel, grid, each, hilo }. Saved
     after every move, offered again ("Carry on") on the game's setup and the home, gone at the end. Kept a day, on this
     phone only: the players are this phone's indexes, and a game passed around one phone makes no sense on another.
     Match point with friends and Doubles keep their own save (racket.friends, app/match.js, 14 days). A game's end
     drops its save in the same moment it tells BALL, and every save carries the id the end logs with (BALL and
     R.prog count an id once), so a carried-on game is logged once. */
  const LIVE = "racket.live", LIVE_MS = 864e5;
  const liveAll = () => { try { const v = JSON.parse(localStorage.getItem(LIVE) || "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch(e){ return {}; } };
  const liveWrite = v => { try { if(Object.keys(v).length) localStorage.setItem(LIVE, JSON.stringify(v)); else localStorage.removeItem(LIVE); } catch(e){} };
  const fresh = v => !!v && typeof v === "object" && !!v.t && Date.now() - v.t < LIVE_MS;
  R.live = {
    KEY: LIVE, MS: LIVE_MS,
    get(game){ const v = liveAll()[game]; return fresh(v) ? v : null; },
    put(game, v){ const a = liveAll(); for(const k in a) if(!fresh(a[k])) delete a[k]; a[game] = Object.assign({}, v, { t: Date.now() }); liveWrite(a); },
    drop(game){ const a = liveAll(); if(game in a){ delete a[game]; liveWrite(a); } },
    /* the players of a saved game are all still on this phone, each once */
    players: ids => Array.isArray(ids) && ids.length > 1 && new Set(ids).size === ids.length && ids.every(i => Number.isInteger(i) && i >= 0 && i < s.players.length)
  };
  /* T("English", "Nederlands"): the text in the chosen language */
  R.T = (en, nl) => R.store.lang === "nl" ? nl : en;
  /* L(["English", "Nederlands"]) */
  R.L = a => Array.isArray(a) ? R.T(a[0], a[1]) : a;
  /* the card a game's setup shows for a saved one: what it is, then Carry on (#carry) */
  R.live.card = line => '<div class="q-paused hs-card m-live"><p><b>' + R.T("Your game is waiting", "Je spel wacht") + "</b>" + line +
    '</p><button class="go hs-btn" id="carry">' + R.T("Carry on", "Verder spelen") + "</button></div>";
})(window.RACKET);

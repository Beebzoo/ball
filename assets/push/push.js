const PUSH_KEY = "ball4-push";
const PUSH_VAPID_PUBLIC = "BKsph3gmO6oM-mhT1SnnqiF3pSvDriWCI-0vbRmUAO0PLQb7sIMFAAuHW2woi7fDW1r6GZMX6cQWdHkSPuQLO94";
let PUSH_ASK_DELAY = 1500;
const PUSH_WANTS = { streak: true, callit: true };
function pushLocal(){ try{ return JSON.parse(localStorage.getItem(PUSH_KEY)) || {}; }catch(e){ return {}; } }
function pushLocalSet(o){ try{ localStorage.setItem(PUSH_KEY, JSON.stringify(Object.assign(pushLocal(), o))); }catch(e){} }
function pushWants(){ const w = pushLocal().wants; return { streak: !w || w.streak !== false, callit: !w || w.callit !== false }; }
function pushAge(){ try{ const a = acct(); return a.ageOk ? "ok" : a.asked16 ? "no" : pushLocal().over16 ? "ok" : "ask"; }catch(e){ return "ask"; } }
const pushAgeTick = () => '<label class="fyccheck"><input type="checkbox" id="pushage"><span><b>I\'m 16 or older</b><small>Reminders are for 16 and over.</small></span></label>';
function pushSupported(){
try{
return typeof navigator !== "undefined" && "serviceWorker" in navigator && typeof window !== "undefined" &&
"PushManager" in window && typeof Notification !== "undefined" && !!PUSH_VAPID_PUBLIC && !pushNeedsInstall();
}catch(e){ return false; }
}
function pushNeedsInstall(){
try{ return /iPhone|iPad|iPod/.test(navigator.userAgent || "") && !(typeof isStandalone === "function" && isStandalone()); }catch(e){ return false; }
}
function pushState(){
if(!pushSupported()) return "unsupported";
try{ if(Notification.permission === "denied") return "denied"; }catch(e){}
const L = pushLocal();
if(L.on){ try{ if(Notification.permission !== "granted") return "off"; }catch(e){} return "on"; }
return "off";
}
function pushKeyBytes(s){
const b = String(s || "").replace(/-/g, "+").replace(/_/g, "/"), pad = b + "=".repeat((4 - b.length % 4) % 4);
const raw = atob(pad), out = new Uint8Array(raw.length);
for(let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
return out;
}
const PUSH_WHY = { daily: "daily", lockin: "lockin" };
const pushSheet = why => '<div class="pushsheet"><h2>Remind you tomorrow?</h2>' +
'<p class="pgsheetp">One nudge a day: in the evening when your scarf is at risk, or when your card is about to lock. Plus Call It results if you play. Off again in Settings whenever you like.</p>' +
(pushAge() === "ask" ? pushAgeTick() : "") +
b4Btn("Remind me", "pushOn('" + why + "')") +
'<button class="acnot" onclick="pushLater()">Not now</button></div>';
function pushGuest(){ try{ return (typeof fycTrial === "function" && fycTrial()) || !acct().linked; }catch(e){ return true; } }
const pushInstallSheet = () => '<div class="pushsheet pushios"><h2>Remind you tomorrow?</h2>' +
'<p class="pgsheetp">On iPhone, reminders work once BALL is on your home screen. Tap <b>Share</b> (the square with the arrow), then <b>Add to Home Screen</b>. Open BALL from there and turn reminders on.</p>' +
(pushGuest() ? '<p class="pushwarn">The home-screen app starts empty. Save your progress first, so your scarf comes with you.</p>' +
b4Btn("Save your progress", "closeSheet();openFyc()") + '<button class="acnot" onclick="closeSheet()">Got it</button>'
: b4Btn("Got it", "closeSheet()")) + '</div>';
function pushAsk(reason){
const L = pushLocal();
if(L.asked || pushAge() === "no") return false;
if(pushNeedsInstall()){
if(L.iosHint) return false;
try{ if($("#overlay").classList.contains("show")) return false; }catch(e){}
pushLocalSet({ iosHint: Date.now(), why: reason });
sheet(pushInstallSheet());
try{ if(typeof popAskUsed === "function") popAskUsed(); }catch(e){}
try{ tlmEvent("push_ask", { why: reason, ios: 1 }); }catch(e){}
return true;
}
if(pushState() !== "off"){ pushLocalSet({ asked: Date.now(), why: reason, skipped: pushState() }); return false; }
try{ if($("#overlay").classList.contains("show")) return false; }catch(e){}
pushLocalSet({ asked: Date.now(), why: reason });
sheet(pushSheet("ask"));
try{ if(typeof popAskUsed === "function") popAskUsed(); }catch(e){}
try{ tlmEvent("push_ask", { why: reason }); }catch(e){}
return true;
}
function pushLater(){ closeSheet(); pushLocalSet({ later: Date.now() }); }
async function pushOn(why){
const age = pushAge();
if(age === "no") return false;
if(age === "ask"){
const t = $("#pushage");
if(!t){ sheet(pushSheet(why)); return false; }
if(!t.checked){ toast("Reminders are for 16 and over.", true); return false; }
pushLocalSet({ over16: true });
}
try{ closeSheet(); }catch(e){}
if(!pushSupported()){ toast(pushNeedsInstall() ? "Add BALL to your home screen first, then turn reminders on in Settings." : "This browser can't take reminders.", true); return false; }
let perm = "default";
try{ perm = Notification.permission; if(perm === "default") perm = await Notification.requestPermission(); }catch(e){ perm = "denied"; }
if(perm !== "granted"){ pushLocalSet({ on: false }); toast("No reminders, then. Allow notifications for BALL in your phone's settings if you change your mind."); pushRedraw(); return false; }
if(!(await pushSession())){ pushLocalSet({ on: false }); pushNoSession(); pushRedraw(); return false; }
let sub = null;
try{
const reg = await navigator.serviceWorker.ready;
sub = await reg.pushManager.getSubscription();
if(!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushKeyBytes(PUSH_VAPID_PUBLIC) });
}catch(e){ sub = null; }
if(!sub){ pushLocalSet({ on: false }); toast("Your phone wouldn't take the reminder address. Try again from Settings.", true); pushRedraw(); return false; }
const ok = await pushSend(sub);
if(!ok){ pushLocalSet({ on: false }); toast("BALL can't reach the server right now. Try again from Settings.", true); pushRedraw(); return false; }
pushLocalSet({ on: true, at: Date.now() });
toast("Reminders on. One nudge a day, plus Call It results if you play.");
try{ tlmEvent("push_on", { why: why || "settings" }); }catch(e){}
pushDaySync();
pushRedraw();
return true;
}
async function pushSession(){
try{
if(acct().signedIn) return true;
const c = sbClient();
if(!c || !c.auth) return false;
const r = await c.auth.signInAnonymously();
if(!r || r.error || !r.data || !r.data.session) return false;
ACCT.session = r.data.session;
try{ const p = await c.rpc("ensure_profile"); if(p.data && p.data.ok){ ACCT.server = true; acctTake(p.data.profile); } }catch(e){}
return acct().signedIn;
}catch(e){ return false; }
}
function pushNoSession(){
try{ sheet('<div class="pushsheet"><h2>Save your progress first</h2><p class="pgsheetp">BALL can’t keep a reminder for this phone right now. Save your progress, then turn reminders on in Settings.</p>' +
b4Btn("Save your progress", "closeSheet();openFyc()") + '<button class="acnot" onclick="closeSheet()">Not now</button></div>'); }catch(e){}
}
async function pushSend(sub){
try{
const j = sub.toJSON ? sub.toJSON() : sub, keys = j.keys || {};
let tz = null; try{ tz = Intl.DateTimeFormat().resolvedOptions().timeZone || null; }catch(e){}
const p = { endpoint: j.endpoint, p256dh: keys.p256dh, auth: keys.auth, tz, offset: -new Date().getTimezoneOffset(), wants: pushWants() };
try{ p.ua = tlmUA(); }catch(e){}
const r = await sbClient().rpc("push_subscribe", { p });
if(r.error || !r.data || !r.data.ok) return false;
pushLocalSet({ endpoint: j.endpoint, tz, uid: (() => { try{ return acct().id; }catch(e){ return null; } })() });
return true;
}catch(e){ return false; }
}
async function pushOff(quiet){
const L = pushLocal();
let endpoint = L.endpoint || null;
try{
const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
if(sub){ endpoint = sub.endpoint || endpoint; await sub.unsubscribe(); }
}catch(e){}
pushLocalSet({ on: false, endpoint: null });
try{ if(endpoint) sbClient().rpc("push_unsubscribe", { p_endpoint: endpoint }).then(() => {}, () => {}); }catch(e){}
if(!quiet) toast("Reminders off.");
try{ tlmEvent("push_off", {}); }catch(e){}
pushRedraw();
}
function pushToggle(){ audio(); if(pushState() === "on") pushOff(); else pushOn("settings"); }
function pushWant(kind, on){
const w = pushWants(); w[kind] = !!on;
pushLocalSet({ wants: w });
try{ sbClient().rpc("push_prefs", { p_wants: w }).then(() => {}, () => {}); }catch(e){}
if(kind === "streak" && on) pushDaySync();
}
function pushRedraw(){ try{ if(typeof ME_VIEW !== "undefined" && ME_VIEW === "settings") render(); }catch(e){} }
function pushDay(day, done){
const L = pushLocal();
if(!L.on || !pushWants().streak) return false;
const d = String(day || dayKey());
pushMoveIfNeeded(L);
if(L.day === d && done) return false;
try{ sbClient().rpc("push_day", { p_day: d, p_done: !!done }).then(r => { if(r && !r.error) pushLocalSet({ day: done ? d : null }); }, () => {}); }catch(e){ return false; }
return true;
}
let PUSH_MOVING = false;
async function pushMoveIfNeeded(L){
if(PUSH_MOVING) return false;
try{
L = L || pushLocal();
const id = acct().id;
if(!L.on || !L.uid || !id || L.uid === id) return false;
PUSH_MOVING = true;
const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
if(sub) await pushSend(sub);
return true;
}catch(e){ return false; }finally{ PUSH_MOVING = false; }
}
function pushDaySync(){ try{ if(threeToday().all) pushDay(dayKey(), true); }catch(e){} }
function pushEvent(kind, arg){
if(kind === "lockin" || kind === "ask"){ setTimeout(() => { try{ pushAsk(kind === "ask" ? (arg || "three") : kind); }catch(e){} }, PUSH_ASK_DELAY); return; }
if(kind === "daily") return;
if(kind === "three"){ pushDay(arg, true); return; }
if(kind === "boot"){ if(pushAge() === "no" && pushLocal().on) pushOff(true); else pushBoot(); }
}
async function pushBoot(){
const L = pushLocal();
if(!L.on || !pushSupported()) return;
try{
if(Notification.permission !== "granted"){ pushLocalSet({ on: false }); return; }
const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
if(!sub){ pushLocalSet({ on: false }); return; }
if(sub.endpoint !== L.endpoint) await pushSend(sub);
else pushMoveIfNeeded(L);
pushDaySync();
}catch(e){}
}
function pushSettingsHTML(){
const st = pushState(), w = pushWants();
let row;
if(pushAge() === "no"){
row = '<div class="accard pushcard"><span><small>Reminders</small><b>For 16 and over</b><em>You can turn them on once you\'re 16.</em></span></div>';
}else if(st === "unsupported"){
row = '<div class="accard pushcard"><span><small>Reminders</small><b>Not on this browser</b><em>' +
(pushNeedsInstall() ? "Add BALL to your home screen first, then come back here." : "This browser can't take reminders.") + '</em></span></div>';
}else if(st === "denied"){
row = '<div class="accard pushcard"><span><small>Reminders</small><b>Blocked by your phone</b><em>Allow notifications for BALL in your phone\'s settings, then come back here.</em></span></div>';
}else{
row = '<div class="accard pushcard"><span><small>Reminders</small><b>' + (st === "on" ? "On" : "Off") + '</b><em>Never at night. One nudge a day, and Call It\'s news.</em></span>' +
'<button class="pushsw" role="switch" aria-checked="' + (st === "on") + '" aria-label="Reminders" onclick="pushToggle()"><i></i></button></div>' +
(st === "on"
? '<label class="fyccheck pushwant"><input type="checkbox"' + (w.streak ? " checked" : "") + ' onchange="pushWant(\'streak\', this.checked)"><span><b>Scarf at risk</b><small>In the evening, when today\'s three aren\'t done yet.</small></span></label>' +
'<label class="fyccheck pushwant"><input type="checkbox"' + (w.callit ? " checked" : "") + ' onchange="pushWant(\'callit\', this.checked)"><span><b>Card about to lock, and results</b><small>The day before your Call It card locks, with calls still to make. And in the morning, what the results did to your leagues.</small></span></label>'
: "");
}
return '<div class="b6hdr">Reminders</div>' + row +
'<p class="pushnote">With reminders on, the server keeps this phone\'s push address, its time zone and whether today\'s three are done. Turning them off removes it.</p>';
}

/* The Grey · Luca director (window.LucaDirector): the one executor between the brain, the voice, the agent, the tours
 * and a shell. Contract: qa/ROUND-2.md "Round 2b contract" (D3). Notes: qa/r2b/director/NOTES.md.
 *
 * The shells only render and move. Everything Luca decides, says or does goes through here:
 *   ask(text, {via})        LucaTours.word -> LucaBrain.ask -> ui.reply -> speak (voice ids) -> run(actions)
 *   run(actions)            every Reply action, in order, one plan at a time (a newer ask or run supersedes it)
 *   speak(text, opts)       caption + voice: bank clips by id (LucaVoice.play), else LucaVoice.speak (a bank line by
 *                           its text, else a silent mime: D1, the device voice is off), and ui.caption(text) always
 *   menu()                  what the quick menu shows: tip, chips, tours, toggles
 *   setVoice / setFollow / listen, state, on/off
 * It also wires: the mic (listen:final -> ask, an empty command opens the menu), listening state, tour controls, page tips
 * (once per route per session, voice line tip.<route>), Grey events (the brain narrates bids, Bid List and cart), page
 * "Ask Luca" buttons (luca:ask and [data-luca-ask] outside Luca's own UI), and the C entry gate (asks wait behind it).
 *
 * API
 *   register(shell)            shell = {persona: 1|2, body, ui, narrates?}. Calls LucaAgent.register(shell.body). A second
 *                              register replaces the first ('register' event). narrates: true = the shell narrates Grey
 *                              events itself (the director then leaves them alone).
 *   ask(text, {via})           via: 'type' | 'voice' | 'chip' | 'menu' | 'url' (and 'page' for page buttons). Resolves the
 *                              Reply (or null: a tour word, an empty line). Resolves once its actions finished; speech
 *                              may still be playing. The same text twice within 0.9 s runs once.
 *   run(actions, opts)         -> Promise<{ok, results}>   action table in qa/ROUND-2.md; unknown types go to LucaBrain.exec
 *   speak(text, {mood, ids, interrupt}) -> Promise<reason>
 *   greet({force})             -> Promise<Reply|null>   the brain's greeting, rendered (ui.reply via 'greet') and spoken;
 *                              null (skipped) while a linked ?ask=/?tour= is pending, an ask waits or ran in the last 6 s
 *   menu()                     -> {tip, chips: [{label, ask}], tours: [{id, title, blurb}], voice, follow, mic, listening,
 *                                  prompt: {id, text}, placeholder, micHint}
 *   setVoice(on), setFollow(on), listen('once' | 'handsfree' | 'off')   call from a gesture (they unlock the voice)
 *   state                      {persona, voice, follow, listening, tour, busy, gate}
 *   lines(persona?)            -> {id: text}   the director's own voice lines (site/luca/voice/lines/agent.json)
 *   on(evt, fn) -> unsubscribe, off(evt, fn)
 *       'reply' {reply, via, text} · 'busy' {on} · 'tour' {state | null} · 'listen' {state, interim, mode} · 'state' {...}
 *       'speak' {text, ids, persona} · 'tip' {route, text} · 'route' {route, params} · 'hide' {} · 'blocked' {el, reason}
 *       'register' {persona} · 'takeover' {by: 'click'|'route'} (a real click, or the browser's Back, stopped his plan)
 *
 * Shell ui (each shell implements it; every member is optional, missing ones are skipped):
 *   ui.reply(reply, {via, text, depth, stale})  text = the visitor's words (record the user turn from it, C2)
 *   ui.caption(text, {mood, ms, ids, of})       of: 'reply' (same words ui.reply just showed: update that bubble, don't
 *                                               stack a second one) | 'event' | 'tip' | 'tour' | null (body.say)
 *   ui.menu(open) · ui.listening({state, interim, mode}) · ui.tour(state | null) · ui.busy(on) · ui.hide()
 *   body = {travelTo, tap, point, say(text, mood) = LucaDirector.speak(text, {mood}), idle, emote}
 *
 * Rules kept from the shells: care: replies never walk, point or celebrate; guard:/care: replies never get a generic voice
 * line under them; while LucaTours.active narration is text-only and starts no motion (any other plan ends the tour);
 * the agent never taps Accept, and a reply's own actions never include money or commitments (bidSend, bidAccept,
 * checkout...: dropped from auto-run), so those only run from the visitor's tap on a card (run) or the brain's yes flow.
 *
 * Vanilla ES5, no dependencies, no globals besides window.LucaDirector. Safe to include twice. Loads in Node (tests).
 */
(function () {
  'use strict';
  var W = typeof window !== 'undefined' ? window : this;
  if (!W || W.LucaDirector) return;
  var D = W.document;
  var HAS_DOM = !!(D && typeof D.addEventListener === 'function' && typeof D.querySelector === 'function');
  var VERSION = '1.2.0';
  var LOADED_AT = Date.now();

  function B() { return W.LucaBrain || null; }
  function V() { return W.LucaVoice || null; }
  function A() { return W.LucaAgent || null; }
  function T() { return W.LucaTours || null; }
  function G() { return W.Grey || null; }
  function P() { return W.GreyPage || null; }
  function noop() {}
  function now() { return Date.now(); }
  function sleep(n) { return new Promise(function (r) { setTimeout(r, Math.max(0, n)); }); }
  function warn(where, e) { try { if (W.console && W.console.warn) W.console.warn('LucaDirector: ' + where, e); } catch (x) { /* no console */ } }
  function fast() { try { return !!(A() && A().config && A().config().fast); } catch (e) { return false; } }

  /* ---------------- events ---------------- */
  var subs = {};
  function on(evt, fn) { if (typeof fn !== 'function') return noop; (subs[evt] = subs[evt] || []).push(fn); return function () { off(evt, fn); }; }
  function off(evt, fn) { if (subs[evt]) subs[evt] = subs[evt].filter(function (f) { return f !== fn; }); }
  function emit(evt, p) { (subs[evt] || []).slice().forEach(function (f) { try { f(p); } catch (e) { warn('listener ' + evt, e); } }); }
  function trace(kind, detail) {
    try { var ag = A(); if (ag && typeof ag.log === 'function') ag.log('director:' + kind, detail || {}); } catch (e) { /* no agent */ }
  }

  /* ---------------- the shell ---------------- */
  var shell = null;
  function callUi(name, args) {
    var u = shell && shell.ui, f = u && u[name];
    if (typeof f !== 'function') return undefined;
    try { return f.apply(u, args || []); } catch (e) { warn('ui.' + name, e); return undefined; }
  }
  function loaderChoice() { try { return String(W.LucaLoader && W.LucaLoader.choice || ''); } catch (e) { return ''; } }
  function persona() {
    var p = shell && shell.persona;
    if (p === 2 || p === '2') return 2;
    if (p === 1 || p === '1') return 1;
    return loaderChoice() === '2' ? 2 : 1;
  }
  function gateOpen() { try { return !!D && !!D.documentElement && D.documentElement.getAttribute('data-gate') === 'open'; } catch (e) { return false; } }
  function ctx(via) {
    var gp = P();
    return { page: gp ? { option: gp.option || null, route: gp.route || 'home', params: gp.params || {} } : { option: null, route: 'home', params: {} },
      shell: 'luca-' + persona(), via: via || null };
  }
  function route() { var gp = P(); return (gp && gp.route) || 'home'; }

  /* ---------------- the director's own voice lines (voice/lines/agent.json) ----------------
     Fixed agent lines verbatim (luca-agent.js says them through body.say), the acknowledgements Luca says when he acts
     on a page command (these differ by persona: Luca 1 the suave concierge, Luca 2 the upbeat scout), and one line per
     vendor ("Opening Apex.") and compound ("Here's BPC-157."). Agent + tours stay under 5,000 characters per persona. */
  var FIXED = {
    'agent.yours': 'This one\u2019s yours to tap.',
    'agent.stopped': 'Stopped.',
    'agent.follow': 'Right behind you.',
    'agent.stay': 'I\u2019ll stay put.',
    'agent.hide': 'I\u2019ll keep out of your way. Tap me when you need me.',
    'agent.noback': 'There\u2019s no page to go back to.',
    'agent.noforward': 'There\u2019s no page to go forward to.',
    'agent.notfound': 'I can\u2019t find that on this page.',
    'agent.nobox': 'I can\u2019t find a box for that here.',
    'agent.tryit': 'That didn\u2019t work. Want to try it yourself?',
    'agent.cantgo': 'I couldn\u2019t get there.',
    'agent.cantopen': 'I couldn\u2019t open that.',
    'agent.pointme': 'Point me at a chart and I\u2019ll explain it.',
    'agent.nochart': 'There\u2019s no chart on this page.',
    'agent.cantreach': 'I couldn\u2019t get to it.',
    'agent.cantsee': 'I can\u2019t see that on this page.',
    'agent.righthere': 'Right here.',
    'agent.elsewhere': 'That\u2019s on another page. Want me to take you?'
  };
  var PERSONA = {
    'agent.ack.go': { 1: 'Right this way.', 2: 'On it!' },
    'agent.ack.click': { 1: 'Allow me.', 2: 'Got it!' },
    'agent.ack.type': { 1: 'Let me look.', 2: 'Searching!' },
    'agent.voice.off': { 1: 'Captions only, then.', 2: 'Going quiet!' },
    'agent.voice.on': { 1: 'Voice on.', 2: 'Voice on!' },
    'agent.listen.off': { 1: 'I\u2019ve stopped listening.', 2: 'Mic off!' },
    'agent.menu': { 1: 'How may I help?', 2: 'What are we hunting for?' }
  };
  // spoken name of a vendor: "Evergreen Peptides" -> "Evergreen" (the brain says vendors the same way)
  var GENERIC_TAIL = /^(peptides?|labs?|research|co|supply|biochem|biologics|biosciences|compounds?|bio|works|chemicals|lab)$/i;
  function shortName(name) {
    var w = String(name || '').split(' ');
    while (w.length > 1 && GENERIC_TAIL.test(w[w.length - 1])) w.pop();
    return w.join(' ');
  }
  var linesCache = {};
  function lines(p) {
    p = p === 2 || p === '2' ? 2 : 1;
    if (linesCache[p]) return linesCache[p];
    var out = {}, k;
    for (k in FIXED) if (Object.prototype.hasOwnProperty.call(FIXED, k)) out[k] = FIXED[k];
    for (k in PERSONA) if (Object.prototype.hasOwnProperty.call(PERSONA, k)) out[k] = PERSONA[k][p];
    var g = G(), ok = false;
    try {
      g.vendors().forEach(function (v) { out['agent.open.' + v.slug] = 'Opening ' + shortName(v.name) + '.'; });
      g.compounds().forEach(function (c) { out['agent.here.' + c.slug] = 'Here\u2019s ' + c.name + '.'; });
      ok = true;
    } catch (e) { ok = false; }
    if (ok) linesCache[p] = out;   // without Grey data yet, don't cache the short table
    return out;
  }
  function lineText(id, p) { var t = lines(p || persona())[id]; return t == null ? null : t; }
  /* the same line in both voice files: {"id": "text"}; persona-specific lines: {"id": {"1": ..., "2": ...}} */
  function linesJson() {
    var a = lines(1), b = lines(2), out = {};
    Object.keys(a).forEach(function (id) { out[id] = a[id] === b[id] ? a[id] : { 1: a[id], 2: b[id] }; });
    return out;
  }

  /* ---------------- which clip goes with a line ---------------- */
  function key(s) {
    return String(s == null ? '' : s).replace(/[\u2018\u2019\u02bc`]/g, '\'').replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
  }
  var textMaps = {}, idTexts = {}, tourLinesAt = 0;
  function textMap(p) {
    p = p || persona();
    var m = textMaps[p];
    if (m && now() - tourLinesAt < 60000) return m;
    m = {};
    var own = lines(p), it = {};
    Object.keys(own).forEach(function (id) { var k = key(own[id]); it[id] = k; if (!m[k]) m[k] = id; });
    try { (T() && typeof T().lines === 'function' ? T().lines() : []).forEach(function (x) { var k = key(x.text); if (!(x.id in it)) it[x.id] = k; if (!m[k]) m[k] = x.id; }); } catch (e) { /* tours busy */ }
    textMaps[p] = m; idTexts[p] = it; tourLinesAt = now();
    return m;
  }
  /* a clip recorded for words this code no longer says (tours.json or agent.json changed, the clip not re-recorded yet):
     the manifest keeps the words each clip was built with; when the director's own line for that id reads differently,
     the old recording must not play under the new caption (tip.compound once claimed every offer had a lab report).
     Round 3: brain ids too, through LucaBrain.voiceText (bid.declined once promised a revised bid 3-8% lower). */
  function staleClip(id, p) {
    var ps = bankPersona(p), e = ps && ps.ids && !Array.isArray(ps.ids) ? ps.ids[id] : null;
    var rec = e && typeof e === 'object' && typeof e.text === 'string' ? key(e.text) : typeof e === 'string' ? key(e) : '';
    if (!rec) return false;
    textMap(p);
    var cur = idTexts[p] && idTexts[p][id];
    if (!cur) { try { var bt = B() && typeof B().voiceText === 'function' ? B().voiceText(id, p) : null; cur = bt ? key(bt) : ''; } catch (e2) { cur = ''; } }
    return !!cur && cur !== rec;
  }
  // lines whose words vary (a name, a page) but whose clip can be the general one; the caption keeps the exact words
  var PATTERNS = [
    [/^your turn\b/, 'tour.turn'],
    [/^now tap\b/, 'tour.nowtap'],
    [/^i can't find ".+" (?:on this page|here)\.$/, 'agent.notfound'],
    [/^right here: /, 'agent.righthere'],
    [/^that's on .+ want me to take you\?$/, 'agent.elsewhere']
  ];
  var hints = {};   // one-shot: these exact words go with these ids (a tour step's live line, an explanation's brain ids)
  function hint(text, ids) {
    ids = cleanIds(ids); if (!text || !ids.length) return;
    hints[key(text)] = { ids: ids, exp: now() + 90000 };
  }
  function idsFor(text) {
    var k = key(text); if (!k) return [];
    var h = hints[k];
    if (h) { delete hints[k]; if (h.exp > now()) return h.ids.slice(); }
    var id = textMap()[k]; if (id) return [id];
    for (var i = 0; i < PATTERNS.length; i++) if (PATTERNS[i][0].test(k)) return [PATTERNS[i][1]];
    return [];
  }
  function tourOn() { try { return !!(T() && T().active); } catch (e) { return false; } }
  function cleanIds(ids) { return (Array.isArray(ids) ? ids : ids ? [ids] : []).filter(function (x) { return typeof x === 'string' && x; }); }
  function hasClip(id, p) { var v = V(); try { return !!(v && typeof v.has === 'function' && v.has(id, p)) && !staleClip(id, p); } catch (e) { return false; } }
  function bankPersona(p) {
    var v = V(), b = null; try { b = v && v.bank; } catch (e) { b = null; }
    return (b && b.personas && (b.personas[p] || b.personas[String(p)])) || null;
  }
  function bankLoaded(p) {
    var ps = bankPersona(p);
    if (!ps || !ps.ids) return false;
    return Array.isArray(ps.ids) ? ps.ids.length > 0 : Object.keys(ps.ids).length > 0;
  }
  /* the words of a line known only by its ids ("scroll down" -> the brain's ['ack.onit']): the bank's text for each id,
     else the director's own line. D1: whatever he says aloud is also in the bubble, so a clip never plays uncaptioned. */
  function captionOf(ids, p) {
    return ids.map(function (id) {
      var ps = bankPersona(p), e = ps && ps.ids && !Array.isArray(ps.ids) ? ps.ids[id] : null;
      return (e && typeof e.text === 'string' && e.text) || lineText(id, p) || '';
    }).filter(Boolean).join(' ');
  }

  /* ---------------- speaking ---------------- */
  function readMs(text) { var n = String(text || '').length; return fast() ? Math.min(500, 120 + n * 3) : Math.min(9000, 700 + n * 55); }
  function estimate(text, ids, p) {
    var v = V();
    try { if (v && typeof v.estimate === 'function') { var e = v.estimate(ids && ids.length && !text ? ids : text, p); if (e > 0) return e; } } catch (e2) { /* voice busy */ }
    return readMs(text);
  }
  var lastSpokeAt = 0, speakingOf = null, speakSeq = 0, quietSince = 0;
  function speak(text, o) {
    o = o || {};
    text = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    var ids = cleanIds(o.ids);
    if (!ids.length && text) ids = idsFor(text);
    if (gateOpen()) return Promise.resolve('gated');   // C3: behind the entry gate he is hidden and silent
    if (!text && !ids.length) return Promise.resolve('empty');
    var p = persona(), v = V(), mood = o.mood || 'neutral', interrupt = o.interrupt !== false, my = ++speakSeq;
    if (!text) text = captionOf(ids, p);   // ids only: caption the clip's own words (nothing when there is no clip)
    var of = o.of || (tourOn() ? 'tour' : null);
    lastSpokeAt = now(); speakingOf = of || 'say';   // non-null while he talks (body.say lines have no `of`)
    // round 3: a Mandarin line carries an English gloss the shells show small under the bubble text
    var gloss = o.gloss ? String(o.gloss) : '';
    if (text) callUi('caption', [text, { mood: mood, ms: estimate(text, ids, p), ids: ids.slice(), of: of, gloss: gloss || undefined }]);
    emit('speak', { text: text, ids: ids.slice(), persona: p, of: of, gloss: gloss || undefined });
    trace('speak', { text: text, ids: ids });
    var done = function (r) { if (my === speakSeq) { speakingOf = null; quietSince = now(); } return r || 'done'; };
    if (!v) return sleep(readMs(text)).then(function () { return done('novoice'); });
    var p2;
    try {
      var playable = ids.filter(function (id) { return hasClip(id, p); });
      if (playable.length && typeof v.play === 'function') p2 = v.play(playable, { persona: p, interrupt: interrupt, mime: true, text: text || undefined, mood: mood });
      else if (text && typeof v.speak === 'function') p2 = v.speak(text, { persona: p, mood: mood, mime: true, interrupt: interrupt });
      else if (ids.length && typeof v.play === 'function') p2 = v.play(ids, { persona: p, interrupt: interrupt, mime: true });
      else p2 = sleep(readMs(text)).then(function () { return 'novoice'; });
    } catch (e) { warn('speak', e); p2 = sleep(readMs(text)).then(function () { return 'error'; }); }
    return Promise.resolve(p2).then(done, function () { return done('error'); });
  }
  /* no voice ids on a reply: a generic bank line by mood and intent, only when the bank is loaded and the words have no
     clip of their own. Never under a compliance or care line (those are recorded word for word, or mimed). */
  function genericIds(reply, acts) {
    var p = persona(), intent = String(reply.intent || '');
    if (/^(care|guard):/.test(intent) || reply.refused || !bankLoaded(p)) return [];
    var v = V(); try { if (v && typeof v.lineOf === 'function' && v.lineOf(reply.say, p)) return []; } catch (e) { /* voice busy */ }
    var mood = String(reply.mood || ''), moves = (acts || []).some(function (a) { return /^(navigate|go|walkTo|point|show|highlight|openBidList|openCart|perform|click)$/.test(a.type); });
    var id = /apologetic|concerned|thinking/.test(mood) ? 'gen.hmm' : moves ? 'gen.here' : 'gen.done';
    return hasClip(id, p) ? [id] : [];
  }

  /* ---------------- busy ---------------- */
  var asking = 0, planning = 0, wasBusy = false;
  function busyNow() { return asking > 0 || planning > 0; }
  function setBusy() {
    var b = busyNow(); if (b === wasBusy) return;
    wasBusy = b; callUi('busy', [b]); emit('busy', { on: b }); emitState();
  }

  /* ---------------- asking ---------------- */
  var askSeq = 0, lastAsk = { k: '', t: 0, p: null }, waiting = [], lastAskAt = 0;
  function unlock() { try { var v = V(); if (v && typeof v.unlock === 'function') v.unlock(); } catch (e) { /* no voice */ } }
  // C3 and mounting: an ask behind the entry gate, or before any shell registered, waits (a shell gets 8 s to register)
  function blocked() { return gateOpen() || (!shell && now() - LOADED_AT < 8000); }
  var pollT = 0;
  function flush() {
    if (blocked()) { if (waiting.length && !pollT) pollT = setTimeout(function () { pollT = 0; flush(); }, 400); return; }
    var q = waiting.splice(0), live = q.filter(function (job) { return !job.gateDone; });
    // "tick both boxes and enter the storefront" said while C's gate was up: the visitor has just done exactly that
    // (attestation is always theirs). Replaying it on the open storefront only earns "I can't find that". The greeting
    // the waiting ask held back is said instead.
    q.forEach(function (job) { if (job.gateDone) { trace('ask', { dropped: job.text, why: 'gate-accepted' }); job.drop(); } });
    live.forEach(function (job, i) { setTimeout(function () { job(); }, i * 80); });
    if (q.length && !live.length) setTimeout(function () { greet(); }, 200);
  }
  // asks about the entry gate itself: its two boxes, "Enter the storefront", the age line
  var GATE_ASK = /\b(?:tick|check|untick|mark|fill)\b.*\b(?:box|boxes|checkbox(?:es)?)\b|\bcheck ?box(?:es)?\b|\b(?:enter|open|into|get into|let me into)\b.*\b(?:storefront|store front|the store|the site|the shop)\b|\bi(?:'m| am) (?:over )?21\b|\b(?:attest\w*|age gate|i agree|accept the terms)\b/i;
  var MOTION = /^(navigate|go|walkTo|point|show|highlight|openBidList|openCart|click|scroll|type|back|forward|perform|explain|tour|filter)$/;
  function ask(text, opts) {
    opts = opts || {};
    var via = opts.via || 'type';
    text = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, 600);
    if (via === 'type' || via === 'menu' || via === 'chip' || via === 'page') unlock();   // a gesture: let the voice start
    if (!text) { if (via === 'voice' || via === 'menu') callUi('menu', [true]); return Promise.resolve(null); }
    var k = key(text), t = now();
    if (k === lastAsk.k && t - lastAsk.t < 900 && lastAsk.p) return lastAsk.p;   // the page and the shell both passed it on
    var p;
    if (blocked()) {
      var aboutGate = gateOpen() && GATE_ASK.test(text);
      p = new Promise(function (resolve) {
        var job = function () { askNow(text, via).then(resolve); };
        job.text = text; job.drop = function () { resolve(null); };
        // read when the queue flushes: dropped only if the gate it was about has really gone
        if (aboutGate) Object.defineProperty(job, 'gateDone', { get: function () { return !gateOpen(); } });
        waiting.push(job);
      });
      flush();   // starts a light poll: the gate may close without an event, a shell may register late
    } else p = askNow(text, via);
    lastAsk = { k: k, t: t, p: p };
    return p;
  }
  function askNow(text, via) {
    trace('ask', { text: text, via: via });
    lastAskAt = now();
    var tours = T();
    // 1. a tour word ("next", "do it for me", "stop") while a tour runs
    try { if (tours && typeof tours.word === 'function' && tours.word(text)) { emit('reply', { reply: null, via: via, text: text, tourWord: true }); return Promise.resolve(null); } } catch (e) { warn('tour word', e); }
    var my = ++askSeq;
    // the visitor took over: a running Show-me tour ends (a Guide-me tour waiting for them keeps waiting); a plan stops
    var act = tours && tours.active;
    if (act && !act.waitingForUser) { try { tours.stop(); } catch (e) { /* tours busy */ } }
    else if (!act) { planSeq++; try { var ag = A(); if (ag && ag.busy) ag.cancel(); } catch (e) { /* agent busy */ } }
    asking++; setBusy();
    var brain = B();
    return Promise.resolve().then(function () { return brain && typeof brain.ask === 'function' ? brain.ask(text, ctx(via)) : null; })
      .then(null, function (e) { warn('brain.ask', e); return null; })
      .then(function (reply) {
        asking = Math.max(0, asking - 1); setBusy();
        reply = understood(reply, text);
        if (my !== askSeq) { callUi('reply', [reply, { via: via, text: text, stale: true }]); emit('reply', { reply: reply, via: via, text: text, stale: true }); return reply; }
        return deliver(reply, { via: via, text: text }).then(function () { return reply; });
      });
  }
  /* D4: understanding lives in the brain. Only when it answers "fallback" (it didn't understand) does the director try
     the agent's page grammar, a tour request and the voice toggles, so nothing a shell used to catch is lost. */
  var TOUR_RX = /\b(walk me through|guide me|show me how|give me (?:a|the) tour|take me on a tour|(?:quick |site )?tour|teach me|how (?:do|does|can) (?:i|it|bidding|buying)|how to)\b/;
  function tourIntent(l) {
    if (!TOUR_RX.test(l)) return null;
    var id = /\b(bid|bids|bidding|auction)\b/.test(l) ? 'bid' : /\b(buy|buying|checkout|check out|purchase|cart)\b/.test(l) ? 'buy' :
      /\b(judge|grey score|trust|vet|vendor)\b/.test(l) ? 'vendor' : /\b(join|sell|pricing|apply|list my)\b/.test(l) ? 'join' :
      /\b(track|tracking|order status)\b/.test(l) ? 'track' : 'site';
    return { type: 'tour', id: id, mode: /\b(guide me|let me|i'?ll (?:do|click|tap)|teach me|walk me through)\b/.test(l) ? 'guide' : 'show' };
  }
  // a reply that changed data, declined, comforted or asked for consent is never touched
  var KEEP_INTENT = /^(guard|care|bid|bidlist|cart|ticket|pending|order|checkout|pref|voice|listen|follow|tour|page|ui|explain|error|greet|minor)/;
  var TOUR_ASK = /\b(give me (?:a|the) (?:quick )?tour|take me on a tour|show me around|walk me through|guide me through|show me how (?:to|do|does|it works))\b/;
  var IMPERATIVE = /^(?:(?:hey |ok |okay )?luca[, ]+)?(?:please |can you |could you )?(?:take me|bring me|go|head|navigate|jump|open|click|tap|press|scroll|search for|look up|type|show me|pull up|find(?: me)?)\b/;
  function understood(reply, text) {
    if (!reply || typeof reply !== 'object') reply = { say: 'I didn\u2019t catch that one. Try a compound, a vendor, or tell me where to go.', mood: 'apologetic', intent: 'fallback' };
    var intent = String(reply.intent || ''), l = String(text).toLowerCase().replace(/[\u2019]/g, '\''), ag = A(), c = null;
    if (!/^fallback/.test(intent)) {
      var acts = Array.isArray(reply.actions) ? reply.actions.filter(Boolean) : [];
      if (acts.length || KEEP_INTENT.test(intent) || reply.refused) return reply;
      var copy = {}; for (var k in reply) if (Object.prototype.hasOwnProperty.call(reply, k)) copy[k] = reply[k];
      // "give me a tour", "show me how to bid": the tour itself, not a summary of it (the tour speaks its own lines)
      var tr2 = TOUR_ASK.test(l) || /^small:tour/.test(intent) ? tourIntent(l + ' tour') : null;
      if (tr2 && T()) { copy.say = null; copy.html = null; copy.voice = []; copy.chips = []; copy.intent = 'tour:' + tr2.id; copy.actions = [tr2]; return copy; }
      try { c = ag && typeof ag.parse === 'function' ? ag.parse(text) : null; } catch (e) { c = null; }
      if (!c || c.confidence < 0.85) return reply;
      // "explain the heat map": he walks to the chart, hovers it and says the brain's answer there
      if (c.kind === 'explain') { copy.actions = [{ type: 'explain', target: c.target || 'this' }]; return copy; }
      // an explicit page command the brain answered in words only ("click Apex" -> Apex's profile): answer AND do it
      if (!IMPERATIVE.test(l) || !/^(go|click|scroll|back|forward|type)$/.test(c.kind)) return reply;
      copy.actions = [{ type: 'perform', cmd: c }];
      // "take me to vetted vendors" answered with the vetting explainer: the card keeps it, he just says "Right this way."
      if (/^kb:/.test(intent) && c.kind === 'go') copy.spoken = 'ack';
      return copy;
    }
    var tr = tourIntent(l);
    if (tr && T()) return { say: null, intent: 'tour:' + tr.id, actions: [tr], voice: [], chips: [] };
    if (/^(?:please\s+)?(?:be quiet|quiet|hush|shh+|mute|stop talking|stop speaking|voice off|turn (?:off )?(?:your |the )?voice(?: off)?)$/.test(l)) return { say: lineText('agent.voice.off'), intent: 'voice:off', actions: [{ type: 'voice', on: false }], voice: ['agent.voice.off'] };
    if (/^(?:please\s+)?(?:talk to me|speak up|voice on|unmute|turn (?:on )?(?:your |the )?voice(?: on)?)$/.test(l)) return { say: lineText('agent.voice.on'), intent: 'voice:on', actions: [{ type: 'voice', on: true }], voice: ['agent.voice.on'] };
    if (/^(?:stop listening|mic off|turn off the mic)$/.test(l)) return { say: lineText('agent.listen.off'), intent: 'listen:off', actions: [{ type: 'listen', mode: 'off' }], voice: ['agent.listen.off'] };
    try { c = ag && typeof ag.parse === 'function' ? ag.parse(text) : null; } catch (e) { c = null; }
    if (c && c.confidence >= 0.6) return { say: null, intent: 'page:' + c.kind, actions: [{ type: 'perform', cmd: c }], voice: [] };
    return reply;
  }

  /* ---------------- a Reply: render, speak, act ---------------- */
  var CARE_DROP = /^(walkTo|point|highlight|emote|show)$/;
  /* money and commitments never run on their own from a reply: the visitor taps the card button (LucaDirector.run from
     the shell) or says yes to the brain, which then performs it itself */
  var CONSENT = /^(bidSend|bidSendAll|bidSplit|bidAccept|bidDecline|bidCancel|cartBid|bidBuyFull|bidResubmit|checkout|placeOrder|orderPlace|pay)$/;
  function deliver(reply, o) {
    o = o || {};
    var intent = String(reply.intent || ''), care = /^care:/.test(intent);
    var acts = (Array.isArray(reply.actions) ? reply.actions : []).filter(function (a) { return a && a.type && !CONSENT.test(a.type); });
    if (care) acts = acts.filter(function (a) { return !CARE_DROP.test(a.type); });   // C4: calm, no walking or pointing
    callUi('reply', [reply, { via: o.via, text: o.text || null, depth: o.depth || 0 }]);
    emit('reply', { reply: reply, via: o.via, text: o.text || null });
    trace('reply', { intent: intent, say: reply.say || '', actions: acts.map(function (a) { return a.type; }) });
    var ids = cleanIds(reply.voice), explain = acts.some(function (a) { return a.type === 'explain'; });
    var perf = acts.filter(function (a) { return a.type === 'perform' && a.cmd; })[0];
    // a page command he will hand over ("click place demo order": attestation, orders, personal fields) or can't find:
    // no "You got it!" first. The agent's own line is the only one: "This one's yours to tap." / "I can't find that..."
    var doomed = perf && /^(blocked|missing)$/.test(outcomeOf(perf.cmd));
    var ack = perf && !doomed && (!reply.say || reply.spoken === 'ack') ? ackFor(perf.cmd) : null;
    var said;
    if (explain) { if (reply.say) hint(reply.say, ids); said = Promise.resolve('later'); }   // the agent says it after the hover
    else if (ack && (ack.when === 'start' || reply.say)) { said = speak(ack.text, { ids: [ack.id], mood: 'happy', of: 'ack' }); if (reply.say) ack = null; }
    else if (reply.say) said = speak(reply.say, { ids: voiceFor(reply, ids, acts), mood: reply.mood, of: 'reply', gloss: reply.gloss });
    else if (ids.length && !ack && !doomed) said = speak('', { ids: ids, mood: reply.mood, of: 'reply' });
    else said = Promise.resolve('silent');
    if (doomed) trace('ack', { dropped: outcomeOf(perf.cmd), kind: perf.cmd.kind });
    if (!acts.length) return Promise.resolve();
    return run(acts, { reply: reply, via: o.via, depth: o.depth || 0, said: said, ack: ack, seq: o.seq });
  }
  /* the reply's own clips; with the bank loaded but none of them recorded (or no ids at all), a generic line by mood and
     intent (gen.here / gen.done / gen.hmm), never under guard: or care:; nothing generic either: the ids as they are */
  function voiceFor(reply, ids, acts) {
    var p = persona();
    if (ids.length && (!bankLoaded(p) || ids.some(function (id) { return hasClip(id, p); }))) return ids;
    var g = genericIds(reply, acts);
    return g.length ? g : ids;
  }
  /* what the agent is about to do with a page command: 'act' | 'navigate' | 'blocked' | 'missing' (LucaAgent.preview;
     an older agent without it: 'act', as before) */
  function outcomeOf(cmd) {
    var ag = A();
    if (!cmd || !ag || typeof ag.preview !== 'function') return 'act';
    try { return ag.preview(cmd) || 'act'; } catch (e) { return 'act'; }
  }
  /* what Luca says as he acts on a page command the brain passed through with no words of its own */
  function ackFor(cmd) {
    if (!cmd || !cmd.kind) return null;
    var ag = A(), t = cmd.target, f = null, d = null;
    if (/^(blocked|missing)$/.test(outcomeOf(cmd))) return null;
    try { f = ag && t ? ag.find(t) : null; } catch (e) { f = null; }
    if (cmd.kind === 'type') return mkAck('agent.ack.type', 'start');
    if (cmd.kind === 'click' && f) { try { return f.el && ag.canClick(f.el).ok === false ? null : mkAck('agent.ack.click', 'start'); } catch (e) { return null; } }
    if (cmd.kind !== 'go' && cmd.kind !== 'click') return null;
    // "go to this figure": the chart in front of the visitor
    if (cmd.kind === 'go' && /^(figure|chart|graph|map|table|plot|diagram|this)$/i.test(String(t || ''))) return hasFigure() ? mkAck('agent.ack.go', 'start') : null;
    try { d = ag && typeof ag.destination === 'function' && t ? ag.destination(t) : null; } catch (e) { d = null; }
    if (!d) return f && cmd.kind === 'go' ? mkAck('agent.ack.go', 'start') : null;
    var gp = P(), here = gp && gp.route === d.route && (!d.params || !d.params.slug || (gp.params && gp.params.slug === d.params.slug));
    if (here && !d.key) return null;
    var slug = d.params && d.params.slug;
    if (d.route === 'vendor' && slug && !d.key) return mkAck('agent.open.' + slug, 'start') || mkAck('agent.ack.go', 'start');
    if (d.route === 'compound' && slug) return mkAck('agent.here.' + slug, 'arrive') || mkAck('agent.ack.go', 'start');
    return mkAck('agent.ack.go', 'start');
  }
  function hasFigure() {
    if (!HAS_DOM) return false;
    try { return !!D.querySelector('[data-luca-figure],[data-luca="heatmap"],[data-luca="signals"],[data-luca="rankings"],[data-luca="rising"],[data-luca="bidboard"],svg[role="img"],canvas'); } catch (e) { return false; }
  }
  function mkAck(id, when) { var text = lineText(id); return text ? { id: id, text: text, when: when } : null; }

  /* ---------------- running actions ---------------- */
  var planSeq = 0, lastExecAt = 0;
  function run(actions, opts) {
    opts = opts || {};
    var list = (Array.isArray(actions) ? actions : [actions]).filter(function (a) { return a && a.type; });
    var my = opts.seq != null ? opts.seq : ++planSeq;   // a nested reply (from exec) runs inside its parent's plan
    var results = [];
    planning++; setBusy();
    var chain = Promise.resolve();
    list.forEach(function (a, i) {
      chain = chain.then(function () {
        if (my !== planSeq) return null;
        trace('action', { type: a.type, i: i });
        return Promise.resolve().then(function () { return runOne(a, opts, my); })
          .then(function (r) { results.push({ type: a.type, result: r == null ? null : r }); }, function (e) { warn('action ' + a.type, e); results.push({ type: a.type, error: true }); })
          .then(function () { return i < list.length - 1 && my === planSeq ? sleep(fast() ? 20 : 120) : null; });
      });
    });
    return chain.then(function () {
      planning = Math.max(0, planning - 1); setBusy();
      return { ok: my === planSeq, results: results };
    });
  }
  function agentRun(steps) {
    var ag = A(); if (!ag || typeof ag.run !== 'function') return Promise.resolve({ ok: false, reason: 'no-agent' });
    return Promise.resolve(ag.run(steps)).then(null, function () { return { ok: false, reason: 'error' }; });
  }
  // two frames for the new page to paint; a timer backs them up (a hidden tab gets no frames, and the plan must not hang)
  function frames() {
    return new Promise(function (r) {
      var raf = W.requestAnimationFrame || function (f) { return setTimeout(f, 16); }, done = false, fin = function () { if (!done) { done = true; r(); } };
      setTimeout(fin, 400);
      try { raf(function () { raf(function () { setTimeout(fin, 60); }); }); } catch (e) { fin(); }
    });
  }
  function goRoute(rt, params) {
    var ag = A();
    if (ag && typeof ag.go === 'function') return Promise.resolve(ag.go(rt, params || {})).then(function (r) { return frames().then(function () { return r; }); }, function () { return { ok: false }; });
    return execBrain({ type: 'navigate', route: rt, params: params || {} }, {});
  }
  function drawerOpen(kind) {
    try { var t = P().target(kind); return !!t && !t.matches('[data-luca="' + kind + '"]') && t.getBoundingClientRect().width > 0; } catch (e) { return false; }
  }
  function openDrawer(kind, my) {
    if (drawerOpen(kind)) return agentRun([{ do: 'point', target: kind, optional: true }]);
    return agentRun([{ do: 'tap', target: kind }]).then(function (r) {
      // the button wasn't reachable (hidden in a phone menu, no agent): open it the page's own way
      if ((!r || !r.ok) && !(r && (r.blockedAt != null || r.reason === 'cancelled')) && my === planSeq) {
        try { var gp = P(), fn = gp && gp[kind === 'bidlist' ? 'openBidList' : 'openCart']; if (typeof fn === 'function') fn.call(gp); } catch (e) { /* page */ }
      }
      return r;
    });
  }
  // where a canonical key lives, for "show me X" when X isn't on this page
  function routeForKey(k) {
    var m = /^(vendor|score|compound|listing):(.+)$/.exec(String(k || '')), g = G();
    if (m) {
      if (m[1] === 'vendor' || m[1] === 'score') return { route: 'vendor', params: { slug: m[2] } };
      if (m[1] === 'compound') return { route: 'compound', params: { slug: m[2] } };
      try { var l = g && g.listing(m[2]); if (l) return { route: 'compound', params: { slug: l.compound_slug } }; } catch (e) { /* no core */ }
      return null;
    }
    if (/^(heatmap|signals|rankings|rising)$/.test(k)) return { route: 'intelligence', params: {} };
    return null;
  }
  /* a keyed thing (a listing, a vendor, a compound) that lives on another page, where this page can only offer a stand-in:
     on home, GreyPage.target('listing:westfield-...') answers with the generic Retatrutide card. Walking to (and ringing)
     that card while he names Westfield shows the wrong thing, so he takes the visitor to the thing's own page instead.
     null when the real element is here, when we're on its page already, or when the stand-in is the same thing (a
     vendor's card for its score:, C1's hidden-child rule) */
  function elsewhere(target) {
    var k = String(target || ''), m = /^(listing|vendor|score|compound):(.+)$/.exec(k), rt = m ? routeForKey(k) : null;
    if (!rt) return null;
    var gp = P(), ag = A(), f = null;
    if (gp && gp.route === rt.route && (!rt.params.slug || (gp.params && gp.params.slug === rt.params.slug))) return null;
    try { f = ag && ag.find(k); } catch (e) { f = null; }
    if (!f) return rt;
    var fk = String(f.key || (f.el && f.el.getAttribute && f.el.getAttribute('data-luca')) || '');
    if (fk === k) return null;
    var fm = /^(vendor|score):(.+)$/.exec(fk);
    if (fm && /^(vendor|score)$/.test(m[1]) && fm[2] === m[2]) return null;
    return rt;
  }
  // walkTo / point / highlight on a keyed thing: here if it's here, else on its own page, lit so the visitor sees it
  function lookAt(a, opts, my) {
    var rt = opts.via !== 'event' && !tourOn() ? elsewhere(a.target) : null;
    if (!rt) return a.type === 'walkTo' ? agentRun([{ do: 'travel', target: a.target }]) : agentRun([{ do: a.type, target: a.target, optional: true }]);
    trace('lookAt', { target: a.target, route: rt.route });
    // lit once: the reply's own highlight/point on the same thing (walkTo + highlight) does it on arrival
    var lit = a.type === 'walkTo' && ((opts.reply && opts.reply.actions) || []).some(function (b) { return b && b !== a && /^(point|highlight|show)$/.test(b.type) && b.target === a.target; });
    return goRoute(rt.route, rt.params).then(function () {
      if (my !== planSeq) return { ok: false, reason: 'cancelled' };
      var steps = [{ do: 'travel', target: a.target, timeout: 2500 }];
      if (!lit) steps.push({ do: a.type === 'walkTo' ? 'highlight' : a.type, target: a.target, optional: true });
      return agentRun(steps);
    });
  }
  function showTarget(target, opts) {
    var ag = A(), here = null;
    try { here = ag && !elsewhere(target) && ag.find(target); } catch (e) { here = null; }   // a stand-in card doesn't count
    if (here) return agentRun([{ do: 'travel', target: target }, { do: 'highlight', target: target, optional: true }]);
    var rt = routeForKey(target);
    if (rt && ag) return goRoute(rt.route, rt.params).then(function () { return agentRun([{ do: 'travel', target: target, timeout: 2500 }, { do: 'highlight', target: target, optional: true }]); });
    return execBrain({ type: 'show', target: target }, opts);
  }
  function perform(cmd, opts) {
    opts = opts || {};
    var ag = A(); if (!ag || !cmd || typeof ag.perform !== 'function') return Promise.resolve({ ok: false, reason: 'no-agent' });
    if (cmd.kind === 'explain' && opts.say) hint(opts.say, opts.ids);
    return Promise.resolve(ag.perform(cmd, opts.say ? { say: opts.say } : {})).then(function (r) {
      r = r || {};
      if (/^(follow|stay)$/.test(cmd.kind)) emitState();
      if (r.ok && opts.ack && opts.ack.when === 'arrive') speak(opts.ack.text, { ids: [opts.ack.id], mood: 'happy', of: 'ack' });
      // an explanation he couldn't stand next to: still give the brain's answer (not "point me at a chart")
      if (cmd.kind === 'explain' && !r.ok && !r.said && opts.say && r.reason !== 'cancelled') speak(opts.say, { ids: opts.ids, mood: 'neutral', of: 'reply' });
      else if (r.say && !r.said) speak(r.say, { mood: r.ok ? 'neutral' : 'apologetic', of: 'result' });
      return r;
    }, function () { return { ok: false, reason: 'error' }; });
  }
  function startTour(id, mode, after, my) {
    var t = T(); if (!t || !id) return Promise.resolve({ ok: false, reason: 'no-tours' });
    // let Luca finish the line that introduces the tour, then go (unless the visitor moved on meanwhile). The clip is short
    // ("With pleasure. I'll point, you tap."), but without one the mime runs the whole caption (10 s for the guide intro):
    // after 4 s he sets off, and the tour's first line takes over the bubble
    Promise.race([Promise.resolve(after), sleep(fast() ? 60 : 4000)]).then(function () {
      if (my != null && my !== planSeq) return;
      try { t.start(id, { mode: mode === 'guide' ? 'guide' : 'show' }); } catch (e) { warn('tour', e); }
    });
    return Promise.resolve({ ok: true, started: id });
  }
  function body() { return shell && shell.body; }
  function runOne(a, opts, my) {
    var reply = opts.reply || {};
    switch (a.type) {
      case 'navigate': case 'go': return goRoute(a.route, a.params || {});
      case 'walkTo': case 'point': case 'highlight': return lookAt(a, opts, my);
      case 'show': return showTarget(a.target, { depth: opts.depth, my: my });
      case 'openBidList': return openDrawer('bidlist', my);
      case 'openCart': return openDrawer('cart', my);
      case 'click': return perform({ kind: 'click', target: a.target }, {});
      case 'scroll': return agentRun([{ do: 'scroll', dir: a.dir || (a.target ? undefined : 'down'), target: a.target }]);
      case 'type': return agentRun([{ do: 'type', target: a.target || 'search', text: String(a.text || ''), submit: a.submit !== false }]);
      case 'back': return perform({ kind: 'back' }, {});
      case 'forward': return perform({ kind: 'forward' }, {});
      case 'perform': return perform(a.cmd, { say: a.cmd && a.cmd.kind === 'explain' ? reply.say : null, ids: reply.voice, ack: opts.ack });
      case 'tour': return startTour(a.id, a.mode, opts.said, my);
      case 'explain': return perform({ kind: 'explain', target: a.target || 'this' }, { say: a.say || reply.say || null, ids: reply.voice });
      case 'follow': setFollow(a.on !== false); return Promise.resolve({ ok: true });
      case 'voice': setVoice(a.on !== false); return Promise.resolve({ ok: true });
      case 'listen': listen(a.mode || 'once'); return Promise.resolve({ ok: true });
      case 'emote': { var b = body(); try { if (b && typeof b.emote === 'function') b.emote(a.mood || 'happy'); } catch (e) { warn('emote', e); } return Promise.resolve({ ok: true }); }
      case 'filter': {
        var gp = P();
        if (gp && typeof gp.filter === 'function') { try { gp.filter(a.params || {}); } catch (e) { warn('filter', e); } return Promise.resolve({ ok: true }); }
        return execBrain(a, { depth: opts.depth, my: my });
      }
      default: return execBrain(a, { depth: opts.depth, my: my });
    }
  }
  /* data actions (bidAdd, bidSend, bidAccept after a yes, cartAdd, ticket, setPref, ...): the brain performs them and
     answers with a Reply, which is rendered and spoken like any other (and its own actions run inside this plan) */
  function execBrain(a, opts) {
    opts = opts || {};
    var b = B(); if (!b || typeof b.exec !== 'function') return Promise.resolve(null);
    lastExecAt = now();
    return Promise.resolve().then(function () { return b.exec(a); }).then(null, function (e) { warn('exec ' + a.type, e); return null; }).then(function (r) {
      lastExecAt = now();
      if (r && typeof r === 'object' && (r.say || r.html || (r.actions && r.actions.length)) && (opts.depth || 0) < 2) {
        return deliver(r, { via: 'exec', depth: (opts.depth || 0) + 1, seq: opts.my != null ? opts.my : planSeq }).then(function () { return r; });
      }
      return r;
    });
  }

  /* ---------------- the visitor takes over ----------------
     A real click on the page (not on Luca, not the switcher) while one of his plans runs: the visitor is driving now.
     The plan stops where it is, so he never walks on to "the heat map" on the Pricing page they just opened, and the
     agent stands down (on a new page, follow mode takes him to its heading). What he is saying carries on. A tour
     handles its own takeover (LucaTours listens to the agent), and the agent's own taps are untrusted clicks. */
  var UI_SEL = '[data-luca-ui],.l1-root,.l2-root,#l2-panel,[data-luca-agent],.gsw';
  function visitorTookOver(e) {
    if (!e || e.isTrusted === false || !planning || tourOn()) return;
    var t = e.target; if (t && t.nodeType !== 1) t = t.parentElement;
    try { if (!t || !t.closest || t.closest(UI_SEL)) return; } catch (x) { return; }
    takeover('click');
  }
  function takeover(by) {
    planSeq++;
    try { var ag = A(); if (ag && ag.busy) ag.cancel(); } catch (x) { /* agent busy */ }
    trace('takeover', { by: by });
    emit('takeover', { by: by });
  }
  /* the same for the browser's Back / Forward (no click): the page moved, and neither the agent (its clicks, keys and
     history steps) nor a brain action did it in the last 1.2 s. Same-route re-renders and filter changes don't count. */
  var routeKey = '';
  function selfNav() {
    var ag = A(), t;
    try { t = ag ? ag.lastSelfAt : 0; } catch (e) { t = 0; }
    if (ag && typeof t !== 'number') return true;   // an agent that doesn't say: never second-guess it
    return now() - Math.max(t || 0, lastExecAt) < 1200;
  }
  function routeMoved(r, params) {
    var k = r + ':' + ((params && params.slug) || ''), was = routeKey;
    routeKey = k;
    if (was && k !== was && planning && !tourOn() && !selfNav()) takeover('route');
  }

  /* ---------------- toggles ---------------- */
  var listenHandle = null;
  function setVoice(onOff) {
    var v = V(); if (!v) return false;
    unlock();
    try { v.enabled = !!onOff; } catch (e) { /* read-only */ }
    if (!onOff) { try { v.stop(); } catch (e) { /* voice busy */ } }
    emitState();
    return !!onOff;
  }
  function setFollow(onOff) {
    var ag = A(); if (!ag) return false;
    try { ag.follow = !!onOff; } catch (e) { /* read-only */ }
    emitState();
    return !!onOff;
  }
  function listen(mode) {
    var v = V(); if (!v || typeof v.listen !== 'function') return null;
    mode = mode === 'handsfree' || mode === 'off' ? mode : 'once';
    if (mode === 'off') {
      try { if (listenHandle) listenHandle.stop(); } catch (e) { /* mic busy */ }
      listenHandle = null; emitState(); return null;
    }
    unlock();
    try { if (listenHandle && mode === 'handsfree') listenHandle.stop(); } catch (e) { /* mic busy */ }
    try { listenHandle = v.listen({ mode: mode }); } catch (e) { warn('listen', e); listenHandle = null; }
    emitState();
    return listenHandle;
  }

  /* ---------------- state ---------------- */
  function tourState() {
    var t = T(), a = null; try { a = t && t.active; } catch (e) { a = null; }
    return a ? { id: a.id, title: tourTitle(a.id), step: a.title || null, i: a.i, total: a.total, mode: a.mode, waitingForUser: !!a.waitingForUser } : null;
  }
  function state() {
    var v = V(), ag = A(), lis = 'off';
    try { lis = (v && v.listening) || 'off'; } catch (e) { lis = 'off'; }
    var voiceOn = false; try { voiceOn = !!(v && v.enabled); } catch (e) { voiceOn = false; }
    var follow = false; try { follow = !!(ag && ag.follow); } catch (e) { follow = false; }
    return { persona: persona(), voice: voiceOn, follow: follow, listening: lis, tour: tourState(), busy: busyNow(), gate: gateOpen(), registered: !!shell };
  }
  var stateT = 0;
  function emitState() { clearTimeout(stateT); stateT = setTimeout(function () { emit('state', state()); }, 0); }

  /* ---------------- the quick menu ---------------- */
  var CHIPS = {
    home: ['Take me to vetted vendors', 'Show me the heat map', 'Open BPC-157', 'Search for retatrutide'],
    vendors: ['Open Apex', 'Which vendor has the best testing?', 'Scroll down', 'Take me to the COA library'],
    vendor: ['Explain the Grey Score', 'Is this vendor legit?', 'Scroll down', 'Take me to vetted vendors'],
    compounds: ['Open BPC-157', 'Search for retatrutide', 'Cheapest Retatrutide 10mg', 'Open my Bid List'],
    compound: ['Who tests this best?', 'Open my Bid List', 'Explain this chart', 'Go back'],
    bidding: ['Open my Bid List', 'Send my Bid List out to bid', 'Show me live bids', 'Take me to the market board'],
    bid: ['Which bid is best?', 'How much time is left?', 'What if nobody bids?', 'Explain the bid board'],
    'bids-won': ['Who’s winning the most bids?', 'How much do people save?', 'What do vendors see?', 'Take me to bidding'],
    'vendor-desk': ['我还有多少时间？', '我中标了吗？', '怎么报价？', 'Switch to English'],
    intelligence: ['Explain the heat map', 'Show me the rankings', 'Where is demand highest?', 'Take me to vetted vendors'],
    coas: ['Search for BPC-157', 'How do I read a COA?', 'Take me to vetted vendors'],
    pricing: ['Take me to the application', 'What does it cost to sell here?', 'Go back'],
    apply: ['Take me to pricing', 'Scroll down', 'Go home'],
    cart: ['Take me to checkout', 'Send my cart out to bid', 'Should I bid or just check out?', 'Go back'],
    checkout: ['Should I bid or just check out?', 'Send my cart out to bid', 'Open my cart', 'Go back'],
    track: ['Where is my order?', 'Take me to vetted vendors', 'Go home'],
    about: ['Take me to the COA library', 'Take me to vetted vendors', 'Go home']
  };
  /* a chip that would only hear "your Bid List is empty" / "your cart is empty" gives way to one that gets somewhere */
  function liveChips(r) {
    var g = G(), list = (CHIPS[r] || CHIPS.home).slice(), bl = 1, cart = 1, bids = 1, gp = P(), c = null;
    try { bl = g.bidList.count(); } catch (e) { bl = 1; }
    try { cart = g.cart.count(); } catch (e) { cart = 1; }
    try { bids = g.bids.all().filter(function (q) { return q && q.bids && q.bids.length; }).length; } catch (e) { bids = 1; }
    try { c = r === 'compound' && gp && gp.params && gp.params.slug ? g.compound(gp.params.slug) : null; } catch (e) { c = null; }
    var swap = function (from, to) { var i = list.indexOf(from); if (i >= 0) { if (to && list.indexOf(to) < 0) list[i] = to; else list.splice(i, 1); } };
    if (!bl) {
      swap('Open my Bid List', c ? 'Put 10 ' + c.name + ' on my Bid List' : r === 'bidding' ? 'Put 10 BPC-157 on my Bid List' : 'How does bidding work?');
      swap('Send my Bid List out to bid', 'How does bidding work?');
    }
    if (!cart) { swap('Take me to checkout', 'Add the cheapest BPC-157 to my cart'); swap('Turn my cart into a bid', null); swap('Send my cart out to bid', null); swap('Should I bid or just check out?', 'How does bidding work?'); swap('Open my cart', 'Add the cheapest BPC-157 to my cart'); }
    if (!bids) swap('Which bid is best?', 'How does bidding work?');
    if (r === 'vendor-desk') { var dl = 'zh'; try { dl = B() && typeof B().deskLang === 'function' ? B().deskLang() : 'zh'; } catch (e) { dl = 'zh'; } if (dl === 'en') list = ['How much time is left?', 'Did I win?', 'How do I make an offer?', 'Switch to 中文']; }
    return list;
  }
  var menuAt = 0;
  function menu() {
    menuAt = now();   // a shell builds its quick menu as it opens it (and refreshes an open one)
    var r = route(), list = liveChips(r).slice(0, 4), tip = null, tours = [], s = state();
    try { var q = B() && typeof B().suggest === 'function' ? (B().suggest(ctx('menu')) || [])[0] : null; if (q && list.indexOf(q) < 0) list.push(q); } catch (e) { /* brain busy */ }
    try { tip = T() && typeof T().tip === 'function' ? T().tip(r) : null; } catch (e) { tip = null; }
    try { tours = T() ? T().list(ctx('menu')).map(function (t) { return { id: t.id, title: t.title, blurb: t.blurb }; }) : []; } catch (e) { tours = []; }
    var v = V(), mic = false; try { mic = !!(v && v.supported && v.supported.stt); } catch (e) { mic = false; }
    return {
      tip: tip || null, chips: list.slice(0, 5).map(function (c) { return { label: c, ask: c }; }), tours: tours,
      voice: s.voice, follow: s.follow, mic: mic, listening: s.listening !== 'off',
      prompt: { id: 'agent.menu', text: lineText('agent.menu') }, placeholder: 'Ask or tell me what to do\u2026',
      micHint: 'Voice uses your browser\u2019s speech service.'
    };
  }
  /* the loader holds a ?ask= or ?tour= that is about to run (behind the C gate, or while the shell settles) */
  function linkPending() { try { var p = W.LucaLoader && W.LucaLoader.pending; return !!(p && (p.ask || p.tour)); } catch (e) { return false; } }
  /* the brain's greeting, rendered and spoken. Skipped (resolves null) when the visitor is already talking to him: a
     linked question or tour about to run, an ask waiting or in flight, a tour on, or an ask in the last 6 s. Otherwise
     the greeting starts and is cut off a moment later ("Hi, I'm Luca..." -> "On it!"), or lands after their command.
     {force: true} greets anyway (a shell's "new conversation" button). */
  // the shared transcript (FIX-ROUND C2) is empty: a fresh conversation, or one the visitor just cleared
  function transcriptEmpty() {
    try { var s = W.sessionStorage && W.sessionStorage.getItem('grey.luca.transcript'); if (!s) return true; var a = JSON.parse(s); return !(a && a.length); }
    catch (e) { return true; }
  }
  /* the quick menu is open right now: the visitor tapped Luca (both shells mark the character aria-expanded and give the
     open menu .is-in; a menu built in the last second counts while its open animation starts) */
  function quickMenuOpen() {
    if (!HAS_DOM) return false;
    if (menuAt && now() - menuAt < 1000) return true;
    try {
      var m = D.querySelectorAll('.l1-menu.is-in,.l2-menu.is-in,[data-luca-menu].is-in');
      for (var i = 0; i < m.length; i++) if (!m[i].hidden && m[i].getBoundingClientRect().width > 0) return true;
    } catch (e) { /* page mid-render */ }
    return false;
  }
  var lastGreetAt = 0;
  function greet(opts) {
    opts = opts || {};
    // never on top of the visitor's first command (in flight, queued behind the gate or a link's ?ask=/?tour=); a recent
    // ask or a tour skips it too, unless the transcript is empty (the visitor pressed "new conversation": greet them)
    var inFlight = linkPending() || waiting.length || asking > 0;
    // the visitor tapped him while he was still walking in: the open menu ("What are we hunting for?") is the hello. The
    // first-visit greeting would repeat the question in voice and transcript and pop its bubble over the menu
    var menuUp = quickMenuOpen(), again = lastGreetAt && now() - lastGreetAt < 20000 && !transcriptEmpty();   // one hello, not two in a row ("Start over" clears the chat: greet)
    if (!opts.force && (inFlight || menuUp || again || ((tourOn() || (lastAskAt && now() - lastAskAt < 6000)) && !transcriptEmpty()))) {
      trace('greet', { skipped: true, why: inFlight ? 'ask' : menuUp ? 'menu' : again ? 'again' : 'recent' });
      return Promise.resolve(null);
    }
    lastGreetAt = now();
    var b = B(), r = null;
    try { r = b && typeof b.greet === 'function' ? b.greet(ctx('greet')) : null; } catch (e) { r = null; }
    return Promise.resolve(r).then(function (g) {
      if (!g) return null;
      callUi('reply', [g, { via: 'greet', text: null }]);
      emit('reply', { reply: g, via: 'greet', text: null });
      speak(g.say, { ids: cleanIds(g.voice), mood: g.mood || 'happy', of: 'reply', gloss: g.gloss });
      return g;
    }, function () { return null; });
  }

  /* ---------------- Grey events: the brain narrates, Luca says it (text-only during a tour) ---------------- */
  var lastEventTalk = 0;
  /* round 3: a narration bubble ("New offer from ...") belongs to the page and the moment it was said on: it goes when
     the visitor changes page, and when the request closes or expires (the expiry line replaces it). ui.clear(of) drops the
     shell's bubble only when it is still showing a line of that kind; the voice stops only while he is saying an event. */
  function clearNarration() {
    if (speakingOf === 'event') { try { var v = V(); if (v && typeof v.stop === 'function') v.stop(); } catch (e) { /* voice busy */ } speakingOf = null; quietSince = now(); }
    callUi('clear', ['event']);
  }
  function narrate(evt, payload) {
    if (!shell || shell.narrates || gateOpen()) return;
    if (evt === 'bid:expired' || evt === 'bid:closed' || evt === 'bid:accepted') clearNarration();
    if (evt === 'bid:closed') return;
    if ((evt === 'bidlist:change' || evt === 'cart:change') && now() - lastExecAt < 1800) return;   // our own action said it
    var b = B(); if (!b || typeof b.onEvent !== 'function') return;
    var r = null; try { r = b.onEvent(evt, payload, ctx('event')); } catch (e) { r = null; }
    if (!r || typeof r !== 'object') return;
    callUi('reply', [r, { via: 'event', event: evt, text: null }]);
    emit('reply', { reply: r, via: 'event', event: evt, text: null });
    var t = now(), big = evt === 'bid:accepted' || evt === 'bid:expired' || /bid-all|desk:event-(won|2h)|desk:lang/.test(String(r.intent || ''));
    var talkingOver = speakingOf && speakingOf !== 'event' && speakingOf !== 'tip';   // never cut off his answer for a bid line
    // during a tour the narration is text-only: the tour is talking (the line is in the transcript and the bubble)
    var mayTalk = function () { return !tourOn() && !gateOpen(); };
    var r0 = route();   // a line that waited for quiet is dropped if the visitor has moved on by then (it stays in the transcript)
    if (r.say && big && mayTalk()) { lastEventTalk = t; whenQuiet(function () { if (mayTalk() && route() === r0) speak(r.say, { ids: cleanIds(r.voice), mood: r.mood, of: 'event', gloss: r.gloss }); }, 15000); }
    else if (r.say && mayTalk() && t - lastEventTalk > 2500 && !talkingOver) { lastEventTalk = t; speak(r.say, { ids: cleanIds(r.voice), mood: r.mood, of: 'event', gloss: r.gloss }); }
    var acts = (r.actions || []).filter(function (a) { return a && /^(walkTo|point|highlight|show|emote)$/.test(a.type); });
    if (!acts.length || tourOn() || busyNow()) return;
    try { if (A() && A().busy) return; } catch (e) { return; }
    run(acts.map(function (a) { return a.type === 'show' ? { type: 'point', target: a.target } : a; }), { via: 'event', reply: r });
  }

  // run fn once he has finished his answer (or after maxMs): the lines that matter wait their turn instead of vanishing
  function whenQuiet(fn, maxMs) {
    var t0 = now();
    (function check() {
      if (!speakingOf || speakingOf === 'event' || speakingOf === 'tip' || now() - t0 > maxMs) { fn(); return; }
      setTimeout(check, 250);
    })();
  }

  /* ---------------- page tips: once per route per session ---------------- */
  var TIP_KEY = 'grey.v1.tips', tipTimer = 0;
  function readTips() { try { return JSON.parse(W.sessionStorage.getItem(TIP_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function writeTips(t) { try { W.sessionStorage.setItem(TIP_KEY, JSON.stringify(t)); } catch (e) { /* private mode */ } }
  var routeKey0 = '';
  function onRoute(p) {
    var r = (p && p.route) || route();
    routeMoved(r, (p && p.params) || {});
    emit('route', { route: r, params: (p && p.params) || {} });
    clearTimeout(tipTimer); deskTicker();
    if (routeKey0 !== r) { if (routeKey0) clearNarration(); routeKey0 = r; }
    if (now() - LOADED_AT < 1500) return;   // the first render: the shell greets instead
    tipTimer = setTimeout(function () { maybeTip(r, 0); }, fast() ? 200 : 950);
  }
  function maybeTip(r, tries) {
    if (!shell || gateOpen() || route() !== r) return;
    try { if (T() && T().active) return; } catch (e) { return; }
    var agentBusy = false; try { agentBusy = !!(A() && A().busy); } catch (e) { agentBusy = false; }
    // he is still talking or walking: wait for a quiet moment (up to ~8 s), never talk over himself
    if (busyNow() || agentBusy || speakingOf || now() - quietSince < 900) {
      if (tries < 8) tipTimer = setTimeout(function () { maybeTip(r, tries + 1); }, 1000);
      return;
    }
    var tipped = readTips(); if (tipped[r]) return;
    if (r === 'vendor-desk' && deskHello()) { tipped[r] = 1; writeTips(tipped); return; }
    var text = null; try { text = T() && T().tip(r); } catch (e) { text = null; }
    if (!text) return;
    tipped[r] = 1; writeTips(tipped);
    emit('tip', { route: r, text: text });
    speak(text, { ids: ['tip.' + r], mood: 'neutral', interrupt: false, of: 'tip' });
  }

  /* round 3: on the Vendor desk Luca works for the vendor: he greets in the desk's language (Mandarin with an English
     gloss by default) and, every 30 s, checks for a request with under two hours left (brain onEvent 'desk:tick') */
  function deskHello() {
    var b = B(); if (!b || typeof b.deskGreet !== 'function') return false;
    var g = null; try { g = b.deskGreet(ctx('tip')); } catch (e) { g = null; }
    if (!g || !g.say) return false;
    callUi('reply', [g, { via: 'greet', text: null }]);
    emit('reply', { reply: g, via: 'greet', text: null });
    speak(g.say, { ids: cleanIds(g.voice), mood: g.mood || 'happy', interrupt: false, of: 'tip', gloss: g.gloss });
    return true;
  }
  var deskTick = 0;
  function deskTicker() {
    clearInterval(deskTick); deskTick = 0;
    if (route() !== 'vendor-desk') return;
    deskTick = setInterval(function () { if (route() !== 'vendor-desk') { clearInterval(deskTick); deskTick = 0; return; } narrate('desk:tick', {}); }, fast() ? 3000 : 30000);
  }

  /* ---------------- wiring ---------------- */
  var wired = { voice: false, tours: false, agent: false, grey: false, dom: false };
  function wire() {
    var v = V(), t = T(), ag = A(), g = G();
    if (v && !wired.voice && typeof v.on === 'function') {
      wired.voice = true;
      v.on('listen:final', function (e) {
        var cmd = e && typeof e.command === 'string' ? e.command : (e && e.text) || '';
        cmd = String(cmd).trim();
        if (!cmd || /^(?:hey |ok |okay |hi )?(?:luca|luka|lucca|louka)[.!?]*$/i.test(cmd)) { callUi('menu', [true]); emit('listen', { state: 'heard', interim: '', mode: safeListening() }); return; }
        ask(cmd, { via: 'voice' });
      });
      v.on('listen:state', function (e) {
        var p = { state: (e && e.state) || 'idle', interim: '', mode: (e && e.mode) || safeListening(), error: e && e.error };
        callUi('listening', [p]); emit('listen', p); emitState();
      });
      v.on('listen:interim', function (e) {
        var p = { state: 'hearing', interim: (e && e.text) || '', mode: safeListening() };
        callUi('listening', [p]); emit('listen', p);
      });
      v.on('voice:change', function () { emitState(); });
    }
    if (t && !wired.tours && typeof t.on === 'function') {
      wired.tours = true;
      t.on('tour:start', function () { textMaps = {}; });
      t.on('tour:step', function (p) {
        if (!p) return;
        if (p.say && p.voice) hint(p.say, [p.voice]);   // a live line (a vendor's numbers): its clip is the step's own
        var s = { id: p.id, title: tourTitle(p.id), step: p.title, i: p.i, total: p.total, say: p.say, mode: p.mode, waitingForUser: !!p.waitingForUser, voice: p.voice || null };
        callUi('tour', [s]); emit('tour', { state: s }); emitState();
      });
      t.on('tour:end', function (p) { callUi('tour', [null]); emit('tour', { state: null, ended: p || null }); emitState(); });
    }
    if (ag && !wired.agent && typeof ag.on === 'function') {
      wired.agent = true;
      ag.on('hide', function () { callUi('hide', []); emit('hide', {}); });
      ag.on('agent:blocked', function (e) { emit('blocked', e || {}); });
    }
    if (g && !wired.grey && typeof g.on === 'function') {
      wired.grey = true;
      g.on('page:change', onRoute);
      // round 3 adds the 24-hour expiry and the Vendor desk's events (the brain answers those only on #/vendor-desk)
      ['bid:new', 'bid:revised', 'bid:accepted', 'bid:expired', 'bid:closed', 'bid:request', 'bid:declined', 'desk:change', 'desk:lang', 'bidlist:change', 'cart:change'].forEach(function (evt) { g.on(evt, function (p) { narrate(evt, p); }); });
      setTimeout(deskTicker, 0);
      g.on('luca:ask', function (p) { var q = p && (p.question || p.q || p.text); if (q && shell) ask(q, { via: 'page' }); });
      g.on('gate:accepted', function () { setTimeout(flush, 300); emitState(); });
    }
    if (HAS_DOM && !wired.dom) {
      wired.dom = true;
      W.addEventListener('grey:gate', function (e) { if (!(e && e.detail && e.detail.open)) setTimeout(flush, 300); emitState(); });
      D.addEventListener('click', visitorTookOver, true);
      // an "Ask Luca" button on the page (not Luca's own chips: the shell passes those on itself)
      D.addEventListener('click', function (e) {
        var el = e && e.target && e.target.closest ? e.target.closest('[data-luca-ask]') : null;
        if (!el || !shell || el.closest('[data-luca-ui],.l1-root,.l2-root,#l2-panel')) return;
        var q = el.getAttribute('data-luca-ask') || ''; if (q) ask(q, { via: 'page' });
      });
    }
  }
  function safeListening() { try { return (V() && V().listening) || 'off'; } catch (e) { return 'off'; } }
  function tourTitle(id) {
    try { var l = T().list('home'); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i].title; } catch (e) { /* tours busy */ }
    return id;
  }
  if (HAS_DOM) {
    // the modules load in order; Grey and the page may come up a little later
    var tries = 0;
    (function hook() { wire(); if ((!wired.grey || !wired.voice || !wired.tours || !wired.agent) && ++tries < 40) setTimeout(hook, 250); })();
    try { if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', wire); } catch (e) { /* old browser */ }
  }

  function register(s) {
    if (!s || typeof s !== 'object') return false;
    shell = { persona: s.persona === 2 || s.persona === '2' ? 2 : 1, body: s.body || null, ui: s.ui || {}, narrates: !!s.narrates };
    textMaps = {};
    wire();
    try { var ag = A(); if (ag && shell.body) ag.register(shell.body); } catch (e) { warn('agent.register', e); }
    var ts = tourState();
    if (ts) callUi('tour', [ts]);
    trace('register', { persona: shell.persona });
    emit('register', { persona: shell.persona });
    emitState();
    setTimeout(flush, 0);
    return true;
  }

  var api = {
    version: VERSION,
    register: register, ask: ask, run: function (actions, opts) { return run(actions, opts || {}); }, speak: speak, greet: greet, menu: menu,
    setVoice: setVoice, setFollow: setFollow, listen: listen, lines: lines, on: on, off: off,
    // extras for tests, the lab and the loader
    narrate: narrate, linesJson: linesJson, idsFor: idsFor, perform: perform,
    _reset: function () { lastGreetAt = 0; menuAt = 0; shell = null; asking = 0; planning = 0; wasBusy = false; waiting = []; lastAsk = { k: '', t: 0, p: null }; lastAskAt = 0; routeKey = ''; hints = {}; textMaps = {}; linesCache = {}; }
  };
  Object.defineProperty(api, 'state', { enumerable: true, get: state });
  Object.defineProperty(api, 'shell', { enumerable: true, get: function () { return shell; } });
  Object.defineProperty(api, 'registered', { enumerable: true, get: function () { return !!shell; } });
  W.LucaDirector = api;
})();

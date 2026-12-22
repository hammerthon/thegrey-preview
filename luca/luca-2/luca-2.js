/* Luca 2 · "Scout": the free-roaming personal shopper for The Grey concept preview.
   He walks and he flies. Short trips along the floor or along a card's top edge are walked in profile: he steps off his
   hover-board, it floats behind him like a pet, and he strolls with alternating legs, arm swing and a little bob. Long or
   vertical trips are flown on the board. On a first visit he walks in from the side.

   Round 2b (qa/ROUND-2.md, "Round 2b contract"): this shell only renders and moves. window.LucaDirector owns the ask
   path, runs every Reply action, plays the voice, wires follow mode, tours, the mic, ?tour= and ?ask=. The shell
   registers {persona: 2, body, ui}:
     body = {travelTo(elOrRect, {how, near, why}), tap(el), point(el), say(text, mood), idle(), emote(mood)}
       travelTo goes anywhere on the page: perched on a card's top edge, beside it, below a header control, or on the
         floor; never on an open drawer, the panel, an interactive control or a figure (sampled with elementsFromPoint).
         A perch stays attached while the page scrolls; when it leaves view he drops to the floor under gravity.
       tap is a visible reach and press (a lunge, the pointing hand, a spark at the fingertip) that resolves at contact;
         a target he can't reach (inside a drawer) gets a remote tap: a spark flies from his finger to it.
     ui = {reply, caption, menu, listening, tour, busy}
       reply: bubble + shared transcript (C2) + chips (C4) + html card; the panel opens only for a card or panel typing.
       caption: his speech bubble; on phones a small docked caption that hides itself and never covers the open panel.
       menu: the quick menu on click (feature 4): tip, chips, a big Talk button, "Ask or tell me what to do…",
         tours (Show me / Guide me), Voice / Follow me / hands-free toggles, Open chat.
       listening: a glow ring, his ear lighting up with sound arcs and a cupped hand, plus a live transcript.
       tour: "2 / 6", Next, Do it for me, Stop in the bubble. busy: a plan is running (no idle wandering meanwhile).
   The mouth follows LucaVoice 'speak:level' (real clip amplitude, or the mime envelope when there is no clip).
   Fix round 1 (qa/review/FIX-ROUND.md) still holds: C1 avoid zones (body, bubble, panel, menu), C2 one transcript
   (sessionStorage 'grey.luca.transcript'), C3 hidden and inert while html[data-gate="open"], C4 exact chips for
   care:/guard: replies, C5 the walk cycle (luca-2-rig.js). Drag Luca onto a card to scan it; drag a listing onto him
   to add it to the Bid List (both go through the director).
   Public: window.Luca = {open, close, toggle, ask, say, walkTo, point, highlight, tour, minimize, isOpen, menu,
   body, ui}. Loads its rig (luca-2-rig.js, same folder) by itself if the page has not. No network calls. */
(function () {
  'use strict';
  if (window.Luca && window.Luca.__scout) return;

  var me = document.currentScript;
  var BASE = me && me.src ? me.src.replace(/[^\/?#]*([?#].*)?$/, '') : '';
  var queue = [];
  // the public API exists immediately; calls made before boot are queued
  var API = window.Luca = {
    __scout: true, version: '2.2',
    open: function () { queue.push(['open', arguments]); }, close: function () { queue.push(['close', arguments]); },
    toggle: function () { queue.push(['toggle', arguments]); }, ask: function () { queue.push(['ask', arguments]); return Promise.resolve(); },
    say: function () { queue.push(['say', arguments]); return Promise.resolve(); }, walkTo: function () { queue.push(['walkTo', arguments]); return Promise.resolve(); },
    point: function () { queue.push(['point', arguments]); return Promise.resolve(); }, highlight: function () { queue.push(['highlight', arguments]); },
    tour: function () { queue.push(['tour', arguments]); }, minimize: function () { queue.push(['minimize', arguments]); },
    menu: function () { queue.push(['menu', arguments]); }, isOpen: function () { return false; }
  };

  function whenReady(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  if (window.Luca2Rig) whenReady(boot);
  else {
    var sc = document.createElement('script'); sc.src = BASE + 'luca-2-rig.js';
    sc.onload = function () { whenReady(boot); };
    (document.head || document.documentElement).appendChild(sc);
  }

  function boot() {
    if (!window.Luca2Rig || API.__booted) return;
    API.__booted = true;

    /* ================= basics ================= */
    var G = window.Grey || null;
    var fmt = G ? G.fmt : { esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }, usd: function (n) { return '$' + Number(n).toFixed(2); } };
    var esc = fmt.esc;
    var mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
    var mqFine = matchMedia('(hover: hover) and (pointer: fine)');
    var R = function () { return mqReduce.matches; };
    var phone = function () { return innerWidth < 640; };
    var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
    var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var now = function () { return performance.now(); };
    function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
    function isEl(x) { return !!x && x.nodeType === 1; }
    function D() { return window.LucaDirector || null; }       // the one executor (ask path, actions, voice, tours, mic)
    function V() { return window.LucaVoice || null; }
    function AG() { return window.LucaAgent || null; }
    function TR() { return window.LucaTours || null; }
    var brainCss = false;
    function brain() {      // greet / suggest / onEvent only: asking and acting belong to the director now
      var B = window.LucaBrain;
      if (B && !brainCss) { brainCss = true; try { if (B.injectCss) B.injectCss(); } catch (e) { /* no head */ } }
      return B || Stub;
    }
    function ctx() {
      var P = window.GreyPage;
      return { page: P ? { option: P.option || null, route: P.route || 'home', params: P.params || {} } : { option: null, route: 'home', params: {} } };
    }
    function plain(s) { return String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }
    function ov(a, b) { var w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); return w > 0 && h > 0 ? w * h : 0; }
    function area(b) { return Math.max(0, b.right - b.left) * Math.max(0, b.bottom - b.top); }
    function trace(kind, detail) { try { if (window.__lucaTrace && window.__lucaTrace.push) window.__lucaTrace.push({ t: Date.now(), kind: kind, detail: detail }); } catch (e) { /* frozen */ } }

    /* ================= session memory: one shared transcript (C2) + this shell's own UI state ================= */
    var TK = 'grey.luca.transcript', UK = 'grey.luca2.ui', OLDK = 'grey.luca2.v1';
    function ssGet(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } }
    function ssSet(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } }
    var U = ssGet(UK) || {};
    (function migrate() {                 // one-time: the old per-shell key held both the chat and the UI state
      var old = ssGet(OLDK); if (!old) return;
      if (U.open == null) U.open = !!old.open;
      if (U.greeted == null) U.greeted = !!old.greeted;
      if (!Array.isArray(ssGet(TK)) && old.msgs && old.msgs.length) {
        ssSet(TK, old.msgs.slice(-60).map(function (m) {
          var o = { who: m.who === 'me' ? 'user' : 'luca', by: 2, text: m.text || '', t: m.t || Date.now() };
          if (m.html) o.html = m.html; if (m.refused) o.refused = true; return o;
        }));
      }
      try { sessionStorage.removeItem(OLDK); } catch (e) { /* ignore */ }
      ssSet(UK, U);
    })();
    delete U.voice;                        // voice on/off lives in LucaVoice ('grey.v1.voice') now
    function saveUI() { ssSet(UK, U); }
    function transcript() { var t = ssGet(TK); return Array.isArray(t) ? t : []; }
    function pushTurn(turn) { var t = transcript(); t.push(turn); if (t.length > 60) t = t.slice(-60); ssSet(TK, t); }
    function turnOf(who, text, html, chips, extra) {
      var o = { who: who, by: 2, text: String(text || ''), t: Date.now() };
      if (html) o.html = html;
      if (Array.isArray(chips)) o.chips = chips.slice();
      if (extra && extra.refused) o.refused = true;
      if (extra && extra.intent) o.intent = String(extra.intent);     // lets either shell keep a care:/guard: reply's chips exact
      return o;
    }
    function careOf(turn) { var i = String((turn && turn.intent) || ''); return { care: /^care:/.test(i), guard: /^guard:/.test(i) }; }

    /* ================= DOM ================= */
    var ICON = {
      voiceOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" fill="currentColor"/><path d="M16 9.5l4.5 5M20.5 9.5l-4.5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
      voiceOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4z" fill="currentColor"/><path d="M15.4 9a4.2 4.2 0 0 1 0 6M17.9 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
      close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
      min: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 15.5h11" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
      expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14.5l5-5 5 5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h12.5M12.5 6.5L18 12l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c.6 4.4 1.9 5.9 6.6 6.6-4.7.7-6 2.2-6.6 6.6-.6-4.4-1.9-5.9-6.6-6.6C10.1 8.9 11.4 7.4 12 3z" fill="currentColor"/></svg>',
      mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.6" y="3" width="6.8" height="11.6" rx="3.4" fill="currentColor"/><path d="M5.6 11.2a6.4 6.4 0 0 0 12.8 0M12 17.6V21M8.8 21h6.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
      chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v6A2.5 2.5 0 0 1 16.5 15H11l-4.2 3.6V15H7.5A2.5 2.5 0 0 1 5 12.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
      play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6.2v11.6L18 12z" fill="currentColor"/></svg>',
      hand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11.5V5.8a1.4 1.4 0 0 1 2.8 0v4.6M11.8 10V4.6a1.4 1.4 0 0 1 2.8 0V10M14.6 10.2V6a1.4 1.4 0 0 1 2.8 0v7.4c0 3.8-2.4 6.6-5.9 6.6-2.2 0-3.5-.9-4.7-2.6L4.4 13.6a1.4 1.4 0 0 1 2.2-1.7L9 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    };
    var root = el('div', 'l2-root');
    root.setAttribute('data-luca-ui', '2');
    var trailLayer = el('div', 'l2-trail'); trailLayer.setAttribute('aria-hidden', 'true');
    var fxLayer = el('div', 'l2-fx'); fxLayer.setAttribute('aria-hidden', 'true');
    var panel = el('section', 'l2-panel');
    panel.id = 'l2-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'false'); panel.setAttribute('aria-labelledby', 'l2-title'); panel.hidden = true;
    panel.innerHTML =
      '<div class="l2-pad" aria-hidden="true"></div>' +
      '<header class="l2-ph">' +
        '<span class="l2-ava" aria-hidden="true"></span>' +
        '<div class="l2-ph-id"><h2 id="l2-title" tabindex="-1">Luca</h2><p><i class="l2-live"></i><span class="l2-sub">Personal shopper<span class="l2-sub-x"> · Scout</span></span></p></div>' +
        '<div class="l2-ph-acts">' +
          '<button type="button" class="l2-ib l2-x l2-expand" data-l2="expand" title="Show the whole chat" aria-label="Show the whole chat" hidden>' + ICON.expand + '</button>' +
          '<button type="button" class="l2-ib l2-voice" data-l2="voice" aria-pressed="false" title="Luca speaks his answers">' + ICON.voiceOff + '</button>' +
          '<button type="button" class="l2-ib l2-x" data-l2="min" aria-label="Minimize Luca" title="Minimize">' + ICON.min + '</button>' +
          '<button type="button" class="l2-ib l2-x" data-l2="close" aria-label="Close chat (Esc)" title="Close (Esc)">' + ICON.close + '</button>' +
        '</div>' +
      '</header>' +
      '<div class="l2-log" role="log" aria-live="polite" aria-relevant="additions text" aria-label="Conversation with Luca" tabindex="0"></div>' +
      '<div class="l2-chips" role="group" aria-label="Suggested questions"></div>' +
      '<form class="l2-form" autocomplete="off"><button type="button" class="l2-slimx" data-l2="expand" aria-label="Show the whole chat" title="Show the whole chat">' + ICON.expand + '</button><label class="l2-sr" for="l2-in">Ask Luca</label>' +
        '<input id="l2-in" class="l2-in" type="text" enterkeyhint="send" maxlength="400" placeholder="Ask about vendors, prices, lab reports…">' +
        '<button type="button" class="l2-fmic" data-l2="talk" aria-label="Talk to Luca" title="Voice uses your browser\u2019s speech service." hidden>' + ICON.mic + '</button>' +
        '<button type="submit" class="l2-send" aria-label="Send">' + ICON.send + '</button></form>' +
      '<p class="l2-foot">Research use only · demo data<span class="l2-foot-hint"> · drag me onto any card</span></p>';
    var bubble = el('div', 'l2-bubble');
    bubble.setAttribute('role', 'status'); bubble.setAttribute('aria-live', 'polite'); bubble.hidden = true;
    bubble.innerHTML = '<div class="l2-b-in"><p class="l2-b-k"></p><i class="l2-b-prog" aria-hidden="true"><b></b></i><p class="l2-b-t"></p><p class="l2-b-g" lang="en" hidden></p><div class="l2-b-acts"></div><button type="button" class="l2-b-x" aria-label="Dismiss">' + ICON.close + '</button></div>';
    var tag = el('button', 'l2-tag', ICON.spark + '<span>Ask Luca</span>');
    tag.type = 'button'; tag.hidden = true; tag.setAttribute('data-l2', 'menu'); tag.setAttribute('aria-label', 'Ask Luca, your personal shopper');
    var fig = el('div', 'l2-fig');
    var lglow = el('i', 'l2-lglow'); lglow.setAttribute('aria-hidden', 'true');
    var art = el('div', 'l2-art');
    var hit = el('button', 'l2-hit');
    hit.type = 'button'; hit.setAttribute('aria-label', 'Luca, your scout. Tap for suggestions'); hit.setAttribute('aria-expanded', 'false'); hit.setAttribute('aria-haspopup', 'dialog');
    hit.title = 'Luca · tap me, or drag me onto a card';
    fig.appendChild(lglow); fig.appendChild(art); fig.appendChild(hit);
    var drop = el('div', 'l2-drop', '<span class="l2-drop-l">Drop it on me</span>');
    var ghost = el('div', 'l2-ghost');
    var menu = el('div', 'l2-menu');
    menu.id = 'l2-menu'; menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', 'Luca: suggestions and controls'); menu.hidden = true;
    menu.innerHTML =
      '<div class="l2-m-head"><span class="l2-m-ava" aria-hidden="true"></span><div class="l2-m-id"><b>Luca</b><span class="l2-m-tip"></span></div>' +
        '<button type="button" class="l2-ib l2-x l2-m-x" data-l2="menu-x" aria-label="Close (Esc)">' + ICON.close + '</button></div>' +
      '<div class="l2-m-ask">' +
        '<button type="button" class="l2-m-talk" data-l2="talk" aria-pressed="false" title="Voice uses your browser\u2019s speech service."><span class="l2-m-talk-ic">' + ICON.mic + '</span><span class="l2-m-talk-l">Talk</span></button>' +
        '<form class="l2-m-form" autocomplete="off"><label class="l2-sr" for="l2-m-in">Ask Luca or tell him what to do</label>' +
          '<input id="l2-m-in" class="l2-m-in" type="text" enterkeyhint="go" maxlength="300" placeholder="Ask or tell me what to do\u2026">' +
          '<button type="submit" class="l2-m-go" aria-label="Go">' + ICON.send + '</button></form>' +
      '</div>' +
      '<div class="l2-m-live" hidden><span class="l2-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="l2-m-heard" aria-live="polite">Listening\u2026</span></div>' +
      '<div class="l2-m-chips" role="group" aria-label="Suggestions for this page"></div>' +
      '<div class="l2-m-tours"><p class="l2-m-h">Walk me through it</p><ul></ul></div>' +
      '<div class="l2-m-foot">' +
        '<button type="button" class="l2-sw" role="switch" aria-checked="false" data-l2="voice"><i aria-hidden="true"></i>Voice</button>' +
        '<button type="button" class="l2-sw" role="switch" aria-checked="false" data-l2="follow"><i aria-hidden="true"></i>Follow me</button>' +
        '<button type="button" class="l2-sw" role="switch" aria-checked="false" data-l2="hands" title="Say \u201cLuca, \u2026\u201d any time"><i aria-hidden="true"></i>\u201cLuca\u201d hands-free</button>' +
        '<button type="button" class="l2-m-chat" data-l2="chat">' + ICON.chat + '<span>Open chat</span></button>' +
      '</div>';
    var hear = el('div', 'l2-hear', '<span class="l2-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="l2-hear-t"></span>');
    hear.setAttribute('role', 'status'); hear.setAttribute('aria-live', 'polite'); hear.hidden = true;
    root.appendChild(trailLayer); root.appendChild(fxLayer); root.appendChild(panel); root.appendChild(drop); root.appendChild(fig); root.appendChild(tag);
    root.appendChild(bubble); root.appendChild(hear); root.appendChild(menu); root.appendChild(ghost);
    document.body.appendChild(root);

    var log = panel.querySelector('.l2-log'), chipsBox = panel.querySelector('.l2-chips'), form = panel.querySelector('.l2-form'),
      input = panel.querySelector('.l2-in'), voiceBtn = panel.querySelector('.l2-voice'), expandBtn = panel.querySelector('.l2-expand'),
      subLine = panel.querySelector('.l2-sub'), fmic = panel.querySelector('.l2-fmic');
    var bK = bubble.querySelector('.l2-b-k'), bT = bubble.querySelector('.l2-b-t'), bG = bubble.querySelector('.l2-b-g'), bActs = bubble.querySelector('.l2-b-acts'), bProg = bubble.querySelector('.l2-b-prog b');
    var mTitle = menu.querySelector('.l2-m-id b'), mTip = menu.querySelector('.l2-m-tip'), mIn = menu.querySelector('.l2-m-in'), mForm = menu.querySelector('.l2-m-form'), mTalk = menu.querySelector('.l2-m-talk'),
      mLive = menu.querySelector('.l2-m-live'), mHeard = menu.querySelector('.l2-m-heard'), mChips = menu.querySelector('.l2-m-chips'),
      mTours = menu.querySelector('.l2-m-tours'), mTourList = menu.querySelector('.l2-m-tours ul'), hearT = hear.querySelector('.l2-hear-t');

    function theme() { var dark = !!(window.GreyPage && GreyPage.option === 'b'); root.classList.toggle('l2-dark', dark); }
    theme();

    /* ================= character ================= */
    var rig = Luca2Rig.create(art, { prefix: 'l2m', reduced: R() });
    // still head-and-shoulders portraits for the panel header (while he is out and about) and the quick menu
    function portrait(host, prefix) {
      try {
        var p = Luca2Rig.create(host, { prefix: prefix, reduced: true });
        p.mood('happy', 1e9); p.lookAt(30, 40); for (var i = 0; i < 50; i++) p.tick(0.05);
        p.svg.setAttribute('viewBox', '44 6 152 152'); p.svg.setAttribute('aria-hidden', 'true'); p.svg.setAttribute('focusable', 'false');
      } catch (e) { /* the header just shows the title */ }
    }
    portrait(panel.querySelector('.l2-ava'), 'l2a'); portrait(menu.querySelector('.l2-m-ava'), 'l2q');
    var trail = new Luca2Rig.Trail(trailLayer);
    var SIZE = function (kind) {
      var p = phone();
      return { home: p ? 86 : 122, seat: p ? 78 : 116, perch: p ? 78 : 108, drag: p ? 86 : 122, compact: p ? 58 : 76, min: p ? 60 : 80 }[kind] || (p ? 86 : 122);
    };
    var sizeT = SIZE('home'), sizeNow = sizeT;
    var fly = new Luca2Rig.Flyer(rig, fig, { height: sizeNow, reduced: R(), onTrail: function (x, y, k, s) { trail.emit(x, y, k, s); } });
    mqReduce.addEventListener && mqReduce.addEventListener('change', function () { fly.reduced = R(); rig.reduced = R(); root.classList.toggle('l2-reduced', R()); });
    root.classList.toggle('l2-reduced', R());

    /* ================= where he lives ================= */
    var where = 'home';             // home | seat | away | stroll | enter | drag | drop | floor
    var awayEl = null, awayTimer = 0, busy = 0, lastAct = now(), dragging = null, started = false, needHome = false, figHidden = false, blinkTok = 0;
    var agentBusy = false, tourState = null, menuOpen = false, listenState = 'off', holdUntil = 0, awayFn = null, awayPinned = false;
    var mouse = { x: -1, y: -1, t: 0 };

    /* ---- no-go zones (C1): open drawers, dialogs, menus, action bars, toasts, the switcher ---- */
    var AVOID_SEL = '[data-luca-avoid], .gsw-host, .gsw';
    var zones = [], zonesAt = -1e9;
    function readZones() {
      zonesAt = now();
      var out = [], list = document.querySelectorAll(AVOID_SEL);
      for (var i = 0; i < list.length; i++) {
        var e = list[i]; if (root.contains(e)) continue;
        var r = e.getBoundingClientRect();
        if (r.width < 4 || r.height < 4 || r.right <= 1 || r.bottom <= 1 || r.left >= innerWidth - 1 || r.top >= innerHeight - 1) continue;
        var cs = getComputedStyle(e);
        if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) continue;
        out.push({ left: Math.max(0, r.left), top: Math.max(0, r.top), right: Math.min(innerWidth, r.right), bottom: Math.min(innerHeight, r.bottom), el: e });
      }
      zones = out; return out;
    }
    function Z() { if (now() - zonesAt > 220) readZones(); return zones; }
    function zoneHit(box, pad) {
      pad = pad || 0; var s = 0, zs = Z();
      for (var i = 0; i < zs.length; i++) { var z = zs[i]; s += ov(box, { left: z.left - pad, top: z.top - pad, right: z.right + pad, bottom: z.bottom + pad }); }
      return s;
    }
    /* round 3: what only the visitor may tap (Accept / Decline, the attestation: [data-luca-noclick]) and the page's
       avoid zones, checked against his whole drawn figure (board and glow, ~0.45 W each side), not just his core: on a
       phone his board once sat on the right end of Accept / Decline while he pointed at the offer. skipZ: the zone the
       target itself is in (he stands just outside its edge). */
    var ncRects = [], ncAt = -1e9;
    function noClickRects() {
      if (now() - ncAt < 220) return ncRects;
      ncAt = now(); ncRects = [];
      var nc = document.querySelectorAll('[data-luca-noclick]');
      for (var i = 0; i < nc.length && i < 60; i++) {
        if (root.contains(nc[i])) continue;
        var r = nc[i].getBoundingClientRect();
        if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
        if (r.width * r.height > innerWidth * innerHeight * 0.5) continue;
        ncRects.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
      }
      return ncRects;
    }
    function figureHit(x, b, H, skipZ) {
      var W = H * 240 / 270, f = { left: x - W * 0.45, top: b.top, right: x + W * 0.45, bottom: b.bottom }, zs = Z(), i;
      for (i = 0; i < zs.length; i++) if (zs[i] !== skipZ && ov(f, { left: zs[i].left - 2, top: zs[i].top - 2, right: zs[i].right + 2, bottom: zs[i].bottom + 2 }) > 0) return true;
      var nc = noClickRects();
      for (i = 0; i < nc.length; i++) if (ov(f, { left: nc[i].left - 3, top: nc[i].top - 3, right: nc[i].right + 3, bottom: nc[i].bottom + 3 }) > 0) return true;
      return false;
    }
    function inZone(e) { var zs = Z(); for (var i = 0; i < zs.length; i++) if (zs[i].el === e || zs[i].el.contains(e)) return zs[i]; return null; }
    // the screen box of his body (not the whole aura) for a pose standing on (x, y)
    var POSEBOX = { front: [254, 2, 0.3], side: [253, 0, 0.36], sit: [212, 30, 0.3], walk: [246, 0, 0.36], stand: [246, 0, 0.33] };
    function bodyBox(x, y, H, pose) {
      var p = POSEBOX[pose] || POSEBOX.front, s = H / 270, W = H * 240 / 270;
      return { left: x - W * p[2], right: x + W * p[2], top: y - p[0] * s, bottom: y + p[1] * s };
    }
    // the part of him that may never sit on page content: seated on an edge, his dangling legs may overlap it
    function solidBox(x, y, H, pose) { var b = bodyBox(x, y, H, pose); if (pose === 'sit') b.bottom = y - 4; return b; }
    function bodyNow() { return bodyBox(fly.x, fly.y, fly.H, rig.poseName); }
    function floorY() { return innerHeight - (phone() ? 10 : 14); }
    function headerBottom() {
      var h = document.querySelector('header, [role="banner"]');
      if (!h || root.contains(h)) return 0;
      var r = h.getBoundingClientRect(), p = getComputedStyle(h).position;
      return (p === 'fixed' || p === 'sticky') && r.top <= 2 && r.bottom > 0 && r.bottom < innerHeight * 0.4 ? r.bottom : 0;
    }

    /* ---- what his body would cover: interactive controls and figures are off limits, text costs (L2 "never park on
       a control or figure"; the B hero stat "16") ---- */
    var INTERACTIVE = 'a[href],button,input,select,textarea,summary,label,[role="button"],[role="link"],[role="tab"],[role="checkbox"],[role="switch"],' +
      '[role="slider"],[role="option"],[role="menuitem"],[role="combobox"],[contenteditable="true"],[data-luca-ask],[onclick],[data-act],[data-luca]';
    var FIGURES = 'svg,canvas,img,video,picture,figure,[data-luca-figure],[role="img"]';
    function smallControl(e) {
      if (/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.tagName) || e.querySelector && e.querySelector('input,select,textarea') && e.getBoundingClientRect().height < 120) return true;
      var r = e.getBoundingClientRect();
      return !!e.closest(INTERACTIVE) && (r.width * r.height < innerWidth * innerHeight * 0.045 || r.height < 100);
    }
    function figureEl(e) { return e.matches(FIGURES) || !!e.querySelector('canvas,[data-luca-figure]') || (e.querySelector('svg') && e.querySelector('svg').getBoundingClientRect().height > e.getBoundingClientRect().height * 0.5); }
    function decor(f) { return f.tagName === 'IMG' && f.getAttribute('alt') === '' && !f.closest('figure,[data-luca-figure],[data-luca],a,button'); }
    var rng = document.createRange ? document.createRange() : null;
    function topAt(x, y) {
      var list = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
      for (var i = 0; i < list.length; i++) {
        var n = list[i]; if (!n || root.contains(n)) continue;
        if (n.closest && n.closest('[data-luca-agent]')) continue;          // the agent's own ripples and rings
        return n;
      }
      return null;
    }
    var textNum = false;            // set by textAt: the line under the point carries a number (a price, a score, a stat)
    function textAt(e, x, y) {      // the font size of a line of text under (x, y) in e's own text, or 0
      if (!rng) return 0;
      for (var n = e.firstChild, k = 0; n && k < 40; n = n.nextSibling, k++) {
        if (n.nodeType !== 3 || !/\S/.test(n.nodeValue)) continue;
        rng.selectNodeContents(n);
        var rs = rng.getClientRects();
        for (var i = 0; i < rs.length; i++) { var r = rs[i]; if (x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 2 && y <= r.bottom + 2) { textNum = /\d/.test(n.nodeValue) && n.nodeValue.trim().length <= 60; return parseFloat(getComputedStyle(e).fontSize) || 14; } }
      }
      return 0;
    }
    function cover(box, o) {
      o = o || {};
      var cols = o.cols || 4, rows = o.rows || 6, out = { hard: 0, text: 0, big: 0, num: 0, ctl: 0, n: 0, what: null };
      var vw = innerWidth, vh = innerHeight, big = vw * vh, skip = o.skip || null;
      // the page's tooltips are pointer-events: none (elementsFromPoint never sees them): his body never sits on one
      var tips = tipRects();
      for (var ti = 0; ti < tips.length; ti++) if (ov({ left: box.left - 6, top: box.top - 6, right: box.right + 6, bottom: box.bottom + 6 }, tips[ti]) > 0) { out.hard++; out.what = out.what || { tagName: 'TOOLTIP', getAttribute: function () { return null; } }; }
      for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) {
        var x = box.left + (box.right - box.left) * (i + 0.5) / cols, y = box.top + (box.bottom - box.top) * (j + 0.5) / rows;
        if (x < 0 || y < 0 || x >= vw || y >= vh) continue;
        out.n++;
        var e = topAt(x, y); if (!e || e === document.body || e === document.documentElement) continue;
        if (skip && (skip === e || skip.contains(e))) {
          if (o.hardSkip) { out.hard++; continue; }
          // the thing he shows may be a whole row or card: its own buttons, fields and figures are still never under him
          var ic = e.closest(INTERACTIVE + ',' + FIGURES);
          if (ic && ic !== skip && skip.contains(ic) && !(ic.matches(FIGURES) && decor(ic))) {
            var icr = ic.getBoundingClientRect();
            if (icr.width * icr.height < big * 0.045 || icr.height < 100) { out.hard++; if (!out.what) out.what = ic; }
          }
          continue;
        }
        var c = e.closest(INTERACTIVE);
        if (c && !(skip && c.contains(skip))) {
          // a control he would hide: anything small, or most of a bigger one. A big card (a vendor dossier) may have its
          // plain corner under him: its buttons, figures and headline numbers still may not
          var cr = c.getBoundingClientRect(), ca = cr.width * cr.height;
          if (ca < big * 0.045 || cr.height < 100 || (ca < big * 0.22 && ov(box, cr) > ca * 0.3)) { out.hard++; if (!out.what) out.what = c; continue; }
          out.ctl++;      // the plain part of a big card: fine to pass over, not to idle on (a tap on him would miss it)
        }
        var f = e.closest(FIGURES);
        if (f && decor(f)) f = null;      // a decorative backdrop (alt="", no figure role) is scenery, not content
        if (f) {
          var fr = f.getBoundingClientRect();
          if (fr.width * fr.height < big * 0.4) { out.hard++; if (!out.what) out.what = f; continue; }
          out.text++; continue;
        }
        textNum = false;
        var fs = textAt(e, x, y);
        if (fs) { if (fs >= 26 || e.closest('h1,h2')) out.big++; else if (textNum) out.num++; else out.text++; }
      }
      // his drawn figure (hair, board, glow) reaches past the solid box: a small control in those side strips (a sort
      // tab, a filter chip right beside him) is still under him for a tap
      if (o.padX) {
        for (var si = 0; si < 2; si++) for (var sj = 0; sj < rows; sj++) {
          var sx_ = si ? box.right + o.padX * 0.5 : box.left - o.padX * 0.5, sy_ = box.top + (box.bottom - box.top) * (sj + 0.5) / rows;
          if (sx_ < 0 || sy_ < 0 || sx_ >= vw || sy_ >= vh) continue;
          var se = topAt(sx_, sy_); if (!se || se === document.body || se === document.documentElement) continue;
          if (skip && (skip === se || skip.contains(se))) continue;
          var sc = se.closest(INTERACTIVE); if (!sc || (skip && sc.contains(skip))) continue;
          var scr = sc.getBoundingClientRect();
          if (scr.width * scr.height < big * 0.045 || scr.height < 100) { out.hard++; if (!out.what) out.what = sc; }
        }
      }
      return out;
    }
    function padX(H) { return H * 240 / 270 * 0.15; }
    // what a spot costs for what it covers: prose a little, a heading or a number (a price, a score, a stat) a lot
    function coverCost(cv) { return cv.text * 110 + (cv.num || 0) * 380 + cv.big * 520; }
    function clean(cv) { return !cv.hard && !cv.big && !cv.num; }      // nothing he must not stand on, no headline, no data
    // where he idles (home) he also keeps off the words: a card's name, a stat's label (a passing trip may brush them).
    // A 4-column sample can slip between the letters of a short name, so the line boxes of the words under him count too
    function homeOK(cv, box) { return clean(cv) && cv.text <= 2 && !cv.ctl && (!box || inkOver(box) <= (box.right - box.left) * (box.bottom - box.top) * 0.035); }
    function inkOver(box) {
      var a = 0, L = textEls().concat(dataEls()), rg = document.createRange ? document.createRange() : null;
      if (!rg) return 0;
      for (var i = 0; i < L.length; i++) {
        var e = L[i], r = e.getBoundingClientRect(); if (ov(box, r) <= 0) continue;
        // only the element's own text (its children are on the list themselves)
        for (var c = e.firstChild; c; c = c.nextSibling) {
          if (c.nodeType !== 3 || !/\S/.test(c.nodeValue)) continue;
          rg.selectNodeContents(c); var rs = rg.getClientRects();
          for (var j = 0; j < rs.length; j++) a += ov(box, rs[j]);
        }
      }
      return a;
    }

    /* ---- home: the floor at the right, clear of zones, controls and figures; compact, then a peek, when crowded ---- */
    var homeAlt = null;      // {x, size} a sidestep from the corner while something sits under the usual spot
    function freeX(H, y, pose, o) {      // from the right edge leftwards: the first spot whose body is clear
      o = o || {};
      var W = H * 240 / 270, m = phone() ? 8 : 20, lim = o.limit != null ? o.limit : 0;
      for (var x = innerWidth - m - W / 2; x >= Math.max(m + W / 2, lim); x -= (phone() ? 14 : 22)) {
        var b = bodyBox(x, y, H, pose);
        if (zoneHit(b, 6)) continue;
        if (o.clean && !(o.home ? homeOK(cover(b, { rows: 5 }), solidBox(x, y, H, pose)) : clean(cover(b, { rows: 5 })))) continue;
        return x;
      }
      return null;
    }
    function closedHome() {
      var sizes = U.min ? ['min', 'compact'] : ['home', 'compact'], L = ledges();
      if (homeAlt && homeAlt.w === innerWidth) {
        var hb = bodyBox(homeAlt.x, floorY(), homeAlt.size, 'front');
        if (!zoneHit(hb, 6)) return { x: homeAlt.x, y: floorY(), pose: 'front', size: homeAlt.size, ground: true, compact: homeAlt.size < SIZE('home') };
        homeAlt = null;
      }
      for (var si = 0; si < sizes.length; si++) {
        var H = SIZE(sizes[si]);
        for (var li = 0; li < L.length; li++) { var x = freeX(H, L[li], 'front'); if (x != null) return { x: x, y: L[li], pose: 'front', size: H, ground: true, compact: si > 0 }; }
      }
      // the floor is taken (a bid board's action bars, a drawer): hover in the nearest clean patch of air instead of
      // vanishing; only when there is none does he step out of sight (never sit on top of the action)
      var air = airSpot();
      if (air) return air;
      // nowhere at all (a phone's bid board, cards edge to edge): he peeks in from the right edge, head and shoulders
      // in the gutter, so there is still someone to talk to. Out of sight only if even that edge is a no-go zone
      var Hc = SIZE('compact'), Wc = Hc * 240 / 270, px = innerWidth - Wc * 0.18, pb = bodyBox(px, floorY(), Hc, 'front');
      if (!zoneHit(pb, 2) && !cover({ left: pb.left, top: pb.top, right: Math.min(pb.right, innerWidth - 1), bottom: pb.bottom }, { rows: 4 }).hard) return { x: px, y: floorY(), pose: 'front', size: Hc, ground: true, compact: true, peek: true };
      return { x: innerWidth - Hc * 0.45, y: floorY(), pose: 'front', size: Hc, ground: true, hidden: true };
    }
    var airCache = null;
    function airSpot() {
      var key = innerWidth + 'x' + innerHeight + (isOpen() && !docked ? 'p' : '') + ((window.GreyPage && GreyPage.route) || '');
      if (airCache && airCache.key === key && now() - airCache.t < 1600) {
        var s0 = airCache.sp;
        if (!s0 || !zoneHit(bodyBox(s0.x, s0.y, s0.size, 'front'), 6)) return s0;
      }
      var H = SIZE('compact'), W = H * 240 / 270, pb = panelBox(), best = null, n = 0, top = Math.max(headerBottom(), 0) + H + 16;
      for (var y = floorY() - 30; y >= top && !best && n < 160; y -= 56) {
        for (var x = innerWidth - W / 2 - 14; x >= W / 2 + 14 && n < 160; x -= 44) {
          var b = bodyBox(x, y, H, 'front'); n++;
          if (zoneHit(b, 8) || (pb && ov(b, pb) > 0)) continue;
          var cv = cover(b, { rows: 4 });
          if (clean(cv) && cv.text <= 1) { best = { x: x, y: y, pose: 'front', size: H, ground: false, compact: true, air: true }; break; }
        }
      }
      airCache = { key: key, t: now(), sp: best };
      if (best) trace('home', { air: [Math.round(best.x), Math.round(best.y)] });
      return best;
    }
    function ledges() {      // the floor, then the top edges of wide no-go bars in the lower half (he can stand on a sticky action bar)
      var out = [floorY()];
      Z().forEach(function (z) { if (z.top > innerHeight * 0.45 && z.right - z.left > innerWidth * 0.4) out.push(z.top - 3); });
      return out;
    }
    // something interactive (or a figure) slid under him at home: step aside along the floor, else go compact, else peek
    function homeClear() {
      if (where !== 'home' || fly.busy() || dragging || figHidden || isOpen() && !docked || gateOn || !started) return;
      var H = fly.H, b = bodyBox(fly.x, fly.y, H, 'front'), cv = cover(b, { rows: 5 });
      if (homeOK(cv, solidBox(fly.x, fly.y, H, 'front'))) {
        // standing aside, and the usual corner is clear again: back to it
        if (homeAlt) { homeAlt = null; var k0 = closedHome(), b0 = bodyBox(k0.x, k0.y, k0.size, 'front'), c0 = k0.hidden ? null : cover(b0, { rows: 5 }); if (c0 && homeOK(c0, solidBox(k0.x, k0.y, k0.size, 'front')) && Math.abs(k0.x - fly.x) > 30) { trace('home', { corner: true }); goHome(); return; } homeAlt = { x: fly.x, size: fly.H, w: innerWidth }; }
        return;
      }
      var y = floorY(), lim = innerWidth * (phone() ? 0.3 : 0.5), sizes = [SIZE(U.min ? 'min' : 'home'), SIZE('compact')];
      for (var si = 0; si < sizes.length; si++) {
        var x = freeX(sizes[si], y, 'front', { clean: true, home: true, limit: lim });
        if (x != null) { homeAlt = { x: x, size: sizes[si], w: innerWidth }; trace('home', { sidestep: Math.round(x), size: sizes[si] }); goHome(); return; }
      }
      // nowhere clean on the floor: compact, in the page's right gutter
      var Hc = SIZE('compact'), Wc = Hc * 240 / 270;
      for (var gx = innerWidth - Wc * 0.3 - 2; gx >= innerWidth - 20 - Wc / 2; gx -= 6) {
        var gb = bodyBox(gx, y, Hc, 'front');
        if (!zoneHit(gb, 6) && homeOK(cover(gb, { rows: 5 }), solidBox(gx, y, Hc, 'front'))) { homeAlt = { x: gx, size: Hc, w: innerWidth }; trace('home', { gutter: Math.round(gx) }); goHome(); return; }
      }
      // nowhere at all: a head-and-shoulders peek from the right edge
      homeAlt = { x: innerWidth - Hc * 240 / 270 * 0.18, size: Hc, w: innerWidth }; goHome();
    }
    function homeSpot() {
      if (isOpen() && !docked) {
        var r = panel.getBoundingClientRect();
        if (r.width > 10 && r.top > 40) {
          // seated on the panel's top edge (smaller in the bid room); if that seat would cover something he must not,
          // he stays out of sight and his portrait in the panel header stands in for him
          var Hs = panel.classList.contains('is-bidpeek') ? SIZE('compact') : SIZE('seat');
          var sp = { x: seatX(r, Hs), y: r.top + 2, pose: 'sit', size: Hs, ground: false };
          if (zoneHit(bodyBox(sp.x, sp.y, Hs, 'sit'), 4) > 0 || seatPick.bad) sp.hidden = true;
          return sp;
        }
      }
      return closedHome();
    }
    // where along the panel's top edge he sits: by its left end (over his portrait) unless that puts him on a control,
    // a figure or a headline of the page above (a heat map's legend, a country row); then the right end, then the middle.
    // Re-checked a few times a second, and he only moves seat when the one he is on has gone bad.
    var seatPick = { k: 0, t: 0, w: 0, bad: false };
    function seatX(r, Hs) {
      var left = r.left + (panel.classList.contains('is-slim') ? 96 : (phone() ? 52 : 58) * Hs / SIZE('seat'));
      var xs = [left, r.right - (phone() ? 150 : 170) * Hs / SIZE('seat'), r.left + r.width * 0.5];
      var t = now();
      if (t - seatPick.t > 600 || seatPick.w !== Math.round(r.width)) {
        seatPick.t = t; seatPick.w = Math.round(r.width);
        // his dangling legs never cover the panel's own buttons (voice, minimise, close)
        var btns = Array.prototype.map.call(panel.querySelectorAll('.l2-ph-acts button:not([hidden])'), function (b) { return b.getBoundingClientRect(); });
        var bad = function (x) {
          var full = bodyBox(x, r.top + 2, Hs, 'sit');
          for (var j = 0; j < btns.length; j++) if (ov(full, btns[j]) > 0) return true;
          return !clean(cover(solidBox(x, r.top + 2, Hs, 'sit'), { rows: 4 }));
        };
        seatPick.bad = false;
        if (bad(xs[seatPick.k])) {
          var found = false;
          for (var i = 0; i < xs.length; i++) if (i !== seatPick.k && !bad(xs[i])) { seatPick.k = i; found = true; break; }
          seatPick.bad = !found;          // no clean seat: he steps out of sight and his portrait in the header stands in
        }
        else if (seatPick.k !== 0 && !bad(xs[0])) seatPick.k = 0;
      }
      return xs[seatPick.k] != null ? xs[seatPick.k] : left;
    }
    function homeTrack() {      // glue him home, but a real move (a drawer opened, the panel docked) is walked or flown, never jumped
      var k = homeSpot();
      if (Math.abs(k.x - fly.x) + Math.abs(k.y - fly.y) > 26) { needHome = true; return null; }
      return { x: k.x, y: k.y };
    }
    function setHidden(on) {
      if (on === figHidden) return;
      figHidden = on; fig.classList.toggle('is-hidden', on); hit.tabIndex = on ? -1 : 0;
      if (on) { hideBubble(); hideTag(); }
    }
    // C1: a walk never crosses a no-go zone. He walks only where every step of the way is clear
    function pathClear(x0, x1, y, H, pose) {
      var n = Math.max(2, Math.ceil(Math.abs(x1 - x0) / 24));
      for (var i = 0; i <= n; i++) if (zoneHit(bodyBox(x0 + (x1 - x0) * i / n, y, H, pose), 2) > 0) return false;
      return true;
    }
    // walk along the same ledge when it is close; otherwise fly (landing a little short and walking in when it lands on a surface)
    function travel(sp, o) {
      o = o || {};
      var H = sp.size || fly.H, Wd = H * 240 / 270, dx = sp.x - fly.x;
      var walkMax = o.walkMax != null ? o.walkMax : (phone() ? 250 : 380);
      if (o.how === 'walk') walkMax = phone() ? 340 : 560;
      if (o.how !== 'fly' && fly.grounded && sp.ground && Math.abs(sp.y - fly.y) < 26 && Math.abs(dx) <= walkMax && !figHidden && pathClear(fly.x, sp.x, sp.y, fly.H, 'walk')) {
        return fly.walkTo(sp.x, sp.y, { land: sp.pose, face: sp.face, to: o.to, stick: o.stick, speed: o.speed });
      }
      var wi = 0;
      if (sp.ground && !R() && o.walkIn !== false) {
        var dir = dx < 0 ? -1 : 1;
        var room = sp.surface ? (dir > 0 ? sp.x - sp.surface.left : sp.surface.right - sp.x) - Wd * 0.3 : (dir > 0 ? sp.x - Wd * 0.6 : innerWidth - Wd * 0.5 - sp.x);
        wi = clamp(room, 0, phone() ? 56 : 78); if (wi < 30) wi = 0;
        if (wi && !pathClear(sp.x - dir * wi, sp.x, sp.y, H, 'walk')) wi = 0;     // the walk-in stretch must be clear too
      }
      return fly.flyTo(sp.x, sp.y, { land: sp.pose, face: sp.face, to: o.to, stick: o.stick, trick: o.trick, dur: o.dur, walkIn: wi, ground: !!sp.ground });
    }
    function goHome(opts) {
      opts = opts || {};
      clearTimeout(awayTimer); awayEl = null; awayFn = null; rig.point(null); needHome = false;
      cleanHome();
      var h = homeSpot(); sizeT = h.size;
      where = isOpen() && !docked ? 'seat' : 'home';
      // C1: a drawer or menu slid over where he stands. He is never seen crossing it: he fades out on the spot and
      // reappears at the new home (no walk or flight over its buttons)
      var b0 = bodyNow(), a0 = (b0.right - b0.left) * (b0.bottom - b0.top);
      if (!h.hidden && !figHidden && !dragging && started && zoneHit(b0, 0) > a0 * 0.12) {
        var tok = ++blinkTok;
        setHidden(true); fly.stop();
        return new Promise(function (res) {
          setTimeout(function () {
            if (tok !== blinkTok || dragging) return res(false);
            var k = homeSpot(); sizeT = sizeNow = k.size; fly.setHeight(sizeNow);
            fly.place(k.x, k.y, k.pose); fly.grounded = !!k.ground; fly.rest(k.pose); fly.track(homeTrack);
            setHidden(!!k.hidden); res(true);
          }, R() ? 0 : 280);
        });
      }
      blinkTok++;
      setHidden(!!h.hidden);
      if (h.hidden) { fly.stop(); fly.place(h.x, h.y, h.pose); fly.grounded = true; fly.track(homeTrack); return Promise.resolve(true); }
      if (Math.abs(h.x - fly.x) + Math.abs(h.y - fly.y) < 3 && !fly.busy()) { fly.rest(h.pose); fly.grounded = !!h.ground; fly.track(homeTrack); if (where === 'home') setTimeout(homeClear, 260); return Promise.resolve(true); }
      var to = function () { var k = homeSpot(); return { x: k.x, y: k.y }; };
      return travel(h, { to: to, trick: opts.trick, dur: opts.dur }).then(function (ok) {
        if (ok && !dragging && (where === 'home' || where === 'seat')) {
          var k = homeSpot(); fly.rest(k.pose); fly.grounded = !!k.ground; fly.track(homeTrack);
          if (where === 'home') setTimeout(homeClear, 260);     // never park on a control, a figure or a headline number
        }
        return ok;
      });
    }
    // his corner covers a control, a figure or a headline number (B's hero "16"): the nearest clean spot is home
    function cleanHome() {
      if ((isOpen() && !docked) || homeAlt || gateOn) return;
      var k0 = closedHome(); if (k0.hidden) return;
      var c0 = cover(bodyBox(k0.x, k0.y, k0.size, 'front'), { rows: 5 });
      if (homeOK(c0, solidBox(k0.x, k0.y, k0.size, 'front'))) return;
      var x0 = freeX(k0.size, k0.y, 'front', { clean: true, home: true, limit: innerWidth * (phone() ? 0.3 : 0.5) });
      if (x0 != null) { homeAlt = { x: x0, size: k0.size, w: innerWidth }; trace('home', { clean: Math.round(x0) }); }
    }
    function placeHome() {
      cleanHome();
      var h = homeSpot(); sizeT = sizeNow = h.size; fly.setHeight(sizeNow); fly.place(h.x, h.y, h.pose); fly.grounded = !!h.ground;
      fly.track(homeTrack); where = isOpen() && !docked ? 'seat' : 'home'; setHidden(!!h.hidden);
    }
    // after a trip he lingers a moment, then heads home (never while a plan, a tour, the menu or the mic needs him)
    function homeLater(ms) {
      clearTimeout(awayTimer);
      awayTimer = setTimeout(function back() {
        if (where !== 'away' && where !== 'floor') return;
        if (agentBusy || tourState || dragging || menuOpen || busy || listenFull || (!bubble.hidden && bubbleKind !== 'greet') || now() < holdUntil) { awayTimer = setTimeout(back, 1200); return; }
        goHome();
      }, ms);
    }

    /* ================= targets ================= */
    function cssEsc(s) { return window.CSS && CSS.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&'); }
    function visible(e) {
      if (!e || !e.isConnected) return false;
      var r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
      var cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none';
    }
    function transparent(e) { for (var n = e, i = 0; n && n !== document.body && i < 6; n = n.parentElement, i++) if (+getComputedStyle(n).opacity < 0.05) return true; return false; }
    function keyOf(e) { return e && e.getAttribute ? e.getAttribute('data-luca') : null; }
    function findTarget(key) {
      if (!key) return null;
      if (isEl(key)) return key;
      var A = AG();
      if (A && A.find) { try { var f = A.find(key); if (f && f.el) return f.el; } catch (e) { /* agent busy */ } }
      var t = null;
      try { if (window.GreyPage && GreyPage.target) t = GreyPage.target(key); } catch (e) { t = null; }
      var all = Array.prototype.slice.call(document.querySelectorAll('[data-luca="' + cssEsc(key) + '"]'));
      if (t && all.indexOf(t) < 0) all.unshift(t);
      all = all.map(function (e) {
        if (!transparent(e)) return e;
        var host = e.parentElement && e.parentElement.closest('[data-luca]');
        return host && !root.contains(host) ? host : e;
      });
      all = all.filter(function (e) { return !root.contains(e) && visible(e); });
      if (!all.length) { var m = /^score:(.+)$/.exec(key); return m ? findTarget('vendor:' + m[1]) : null; }
      var inView = function (e) { var r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
      return all.filter(function (e) { return inView(e) && !obscured(e); })[0] || all.filter(inView)[0] || (t && all.indexOf(t) >= 0 ? t : all[0]);
    }
    function waitScroll(e) {
      return new Promise(function (res) {
        var last = null, still = 0, t0 = now();
        (function poll() {
          var r = e.getBoundingClientRect();
          if (last != null && Math.abs(r.top - last) < 0.5) still++; else still = 0;
          last = r.top;
          if (still > 5 || now() - t0 > 1400) return res();
          requestAnimationFrame(poll);
        })();
      });
    }
    function safeArea() {   // the part of the viewport not covered by Luca's own UI or a fixed header
      var bottom = innerHeight - 96;
      if (isOpen() && !docked && phone()) bottom = Math.min(bottom, panel.getBoundingClientRect().top - 12);
      return { top: Math.max(56, headerBottom() + 8), bottom: bottom };
    }
    function pinned(e) {
      for (var n = e; n && n !== document.body; n = n.parentElement) { var p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') return true; }
      return false;
    }
    // a wide figure scrolled up under the header leaves him nowhere beside it but the far floor: nudge the page down a
    // little so he can hover just above it (never in follow mode, which must not move the page)
    function roomAbove(e, mode, o) {
      var sp = spotFor(e, mode);
      if (sp && sp.kind !== 'floor' || mode === 'reach' || o.why === 'follow' || o.why === 'page' || pinned(e)) return sp;
      var r = e.getBoundingClientRect(), need = Math.ceil(headerBottom() + SIZE('perch') + 18 - r.top);
      if (need <= 0 || need > 240 || scrollY < need || r.bottom - need > innerHeight + 200) return sp;
      window.scrollBy({ top: -need, behavior: R() ? 'auto' : 'smooth' });
      return waitScroll(e).then(function () { var s2 = spotFor(e, mode); return s2 || sp; });
    }
    function ensureVisible(e) {
      if (pinned(e)) return Promise.resolve();
      var r = e.getBoundingClientRect(), a = safeArea();
      var need = r.top < a.top || r.top > a.bottom - 40 || (r.bottom > a.bottom && r.height < a.bottom - a.top);
      if (!need) return Promise.resolve();
      var y = scrollY + r.top - a.top - Math.max(0, ((a.bottom - a.top) - Math.min(r.height, a.bottom - a.top)) * 0.35);
      window.scrollTo({ top: Math.max(0, y), behavior: R() ? 'auto' : 'smooth' });
      return waitScroll(e);
    }
    // covered: the page element on top at the target's centre is not part of the target (a drawer or modal is over it)
    function obscured(e) {
      if (!document.elementsFromPoint) return false;
      var r = e.getBoundingClientRect();
      var x = clamp(r.left + r.width / 2, 2, innerWidth - 2), y = clamp(r.top + Math.min(r.height / 2, 40), 2, innerHeight - 2);
      var n = topAt(x, y);
      return !!n && !(n === e || e.contains(n) || n.contains(e));
    }

    /* ---- where to stand for an element: candidate spots, hard limits (zones, the panel, controls, figures, the target
       itself), then the least text covered and the shortest trip ---- */
    function viewW() {
      var vw = innerWidth;
      if (isOpen() && !docked && !phone()) { var pr = panel.getBoundingClientRect(); if (pr.left > 200) vw = Math.min(vw, pr.left - 6); }
      return vw;
    }
    var SHOULDER = { front: 90, side: 89, sit: 48, walk: 82, stand: 82 };     // viewBox units above the ground anchor
    function shoulderOf(sp, H) { var s = H / 270; return { x: sp.x, y: sp.y - (SHOULDER[sp.pose] || 90) * s }; }
    // where his finger lands on a target: the point nearest his shoulder, a little inside it (the same point decides
    // whether a spot is in reach and where the tap goes, so "in reach" really means his finger gets there)
    function aimPt(r, p) {
      var mx = Math.min(r.width * 0.3, 14), my = Math.min(r.height * 0.3, 12);
      return { x: clamp(p.x, r.left + mx, r.right - mx), y: clamp(p.y, r.top + my, r.bottom - my) };
    }
    function reachOf(sp, H, r) { var s = shoulderOf(sp, H), q = aimPt(r, s); return Math.sqrt((q.x - s.x) * (q.x - s.x) + (q.y - s.y) * (q.y - s.y)); }
    function armLen(H) { return 60 * H / 270; }
    function maxLunge() { return phone() ? 36 : 48; }
    function spotAt(kind, r, H, z) {
      var s = H / 270, W = H * 240 / 270, vw = viewW(), vh = innerHeight, a = safeArea(), x, y;
      var perchOK = r.width >= 70 && r.top - 212 * s >= Math.max(6, headerBottom() + 2) && r.top <= a.bottom - 20 && r.top >= 30;
      var surf = { left: r.left + 8, right: r.right - 8 };
      var midY = function () { return clamp(Math.max(r.top, a.top) + Math.min(r.height, a.bottom - Math.max(r.top, a.top)) * 0.5 + H * 0.42, H + 6, vh - 6); };
      switch (kind) {
        case 'perchR': if (!perchOK) return null; x = r.left + clamp(r.width * 0.82, 44, r.width - 30); break;
        case 'perchL': if (!perchOK) return null; x = r.left + clamp(r.width * 0.18, 36, r.width - 30); break;
        case 'perchM': if (!perchOK) return null; x = r.left + r.width * 0.5; break;
        // beside it in the gutter: only where his whole figure (board and glow included) fits on screen, never
        // squeezed half off the edge (B's 60 px gutter beside a bid row)
        case 'besideR': return r.right + W * 0.38 + 6 + W * 0.5 + 4 <= vw ? { x: r.right + W * 0.38 + 6, y: midY(), pose: 'side', face: -1, size: H } : null;
        case 'besideL': return r.left - W * 0.38 - 6 - W * 0.5 - 4 >= 0 ? { x: r.left - W * 0.38 - 6, y: midY(), pose: 'side', face: 1, size: H } : null;
        case 'below':       // header controls: hover just below, close enough that his raised hand reaches it
          if (!(r.top < 200 && r.bottom + H + 24 < vh && r.height < 140)) return null;
          return { x: clamp(r.left + r.width * (r.width > 200 ? 0.78 : 0.5), W / 2 + 6, vw - W / 2 - 6), y: r.bottom + Math.round(H * 0.84) + 6, pose: 'front', size: H };
        case 'under':       // any wide control in the page (a full-width phone button, a form's submit): hover just under it, hand up
          if (r.top < 200 && r.height < 140) return null;            // header controls have 'below'
          if (r.bottom + H + 12 > Math.min(vh, a.bottom) || r.bottom < Math.max(4, headerBottom())) return null;
          return { x: clamp(r.left + r.width * (r.width > 200 ? 0.78 : 0.5), W / 2 + 6, vw - W / 2 - 6), y: r.bottom + Math.round(H * 0.84) + 6, pose: 'front', size: H };
        case 'above':       // hovering just over it on the board (narrow things he can't sit on)
          if (r.top - H - 8 < Math.max(4, headerBottom())) return null;
          return { x: clamp(r.left + r.width * 0.5, W / 2 + 6, vw - W / 2 - 6), y: r.top - 6, pose: 'front', size: H };
        case 'floor':       // standing on the floor below it
          return { x: clamp(r.left + r.width * 0.5, W / 2 + 8, vw - W / 2 - 8), y: floorY(), pose: 'front', size: H, ground: true };
        case 'zoneL': case 'zoneR':      // the target is inside a drawer or popover: stand just outside its edge, facing in
          if (!z) return null;
          // a phone popover leaves a slim margin (A's size popover: 55 px each side): his side-on body (0.72 W) fits there
          var zy = clamp(r.top + Math.min(r.height, 60) / 2 + H * 0.42, H + 6, vh - 6), hw = W * 0.36;
          // (on a desktop the whole figure must fit: never squeezed against the screen edge)
          var edge = phone() ? hw * 2 + 6 : W * 0.5 + hw + 9;
          if (kind === 'zoneL') return z.left - edge >= -1 ? { x: z.left - hw - 5, y: zy, pose: 'side', face: 1, size: H } : null;
          return z.right + edge <= innerWidth + 1 ? { x: z.right + hw + 5, y: zy, pose: 'side', face: -1, size: H } : null;
        case 'wide':        // a clean patch further along the band: kept as an offset from its centre (liveSpot adds it)
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, pose: 'front', size: H };
        case 'zoneT':
          if (!z || z.top - H - 8 < 4) return null;
          return { x: clamp(r.left + r.width * 0.5, W / 2 + 6, innerWidth - W / 2 - 6), y: z.top - 6, pose: 'front', size: H };
        case 'zoneB':       // hovering just under the popover, hand up towards what is in it
          if (!z || z.bottom + H * 0.95 + 10 > Math.min(vh, a.bottom + 60)) return null;
          return { x: clamp(r.left + r.width * 0.5, W / 2 + 6, innerWidth - W / 2 - 6), y: z.bottom + Math.ceil(H * 0.942) + 8, pose: 'front', size: H };
        default:            // 'over': hover at the element's upper right
          var hbO = Math.max(0, headerBottom());      // under a pinned header, never behind it
          return { x: clamp(r.right - W * 0.7, W / 2 + 6, vw - W / 2 - 6), y: clamp(Math.max(r.top, hbO) + H * 0.96, hbO + H + 6, vh - 6), pose: 'front', size: H };
      }
      return { x: clamp(x, W / 2 + 6, vw - W / 2 - 6), y: r.top + 1, pose: 'sit', size: H, ground: true, surface: surf };
    }
    var KINDS = {
      perch: ['perchR', 'perchL', 'perchM', 'besideR', 'besideL', 'below', 'above', 'over'],
      beside: ['besideR', 'besideL', 'perchR', 'perchL', 'below', 'above', 'under', 'perchM', 'over'],
      reach: ['besideR', 'besideL', 'perchR', 'perchL', 'perchM', 'below', 'above', 'under', 'over'],
      figure: ['besideR', 'besideL', 'below', 'above', 'perchR', 'perchL']
    };
    function panelBox() { return isOpen() && !docked ? panel.getBoundingClientRect() : null; }
    function spotFor(e, mode, dbg) {
      mode = KINDS[mode] ? mode : 'perch';
      var r = e.getBoundingClientRect(), H = SIZE('perch'), z = inZone(e), pr = panelBox();
      var kinds = z ? ['zoneL', 'zoneR', 'zoneB', 'zoneT'] : KINDS[mode];
      var best = null, soft = null, far = null, log_ = [], maxR = armLen(H) + maxLunge(), ctl = mode !== 'reach' && (smallControl(e) || figureEl(e));
      var cardR = bubbleKind === 'tour' && !bubble.hidden && bubblePos ? { left: bubblePos[0], top: bubblePos[1], right: bubblePos[0] + bubble.offsetWidth, bottom: bubblePos[1] + bubble.offsetHeight } : null;
      kinds.forEach(function (k, i) {
        var sp = spotAt(k, r, H, z); if (!sp) return;
        var b = bodyBox(sp.x, sp.y, H, sp.pose), why = '';
        if (b.left < -2 || b.right > innerWidth + 2 || b.top < 2 || b.bottom > innerHeight + 2) why = 'off';
        else if (zoneHit(b, 4) > 0) why = 'zone';
        else if (figureHit(sp.x, b, H, z)) why = 'zone';   // round 3: his board never on Accept / Decline
        else if (pr && ov(b, pr) > 0) why = 'panel';
        else if ((!/^perch/.test(k) || ctl) && ov(b, r) > area(b) * (mode === 'figure' ? 0 : 0.06) && !z) why = 'target';   // a field or a button is no ledge
        var cv = why ? null : cover(solidBox(sp.x, sp.y, H, sp.pose), { skip: e, padX: padX(H) });
        var reach = reachOf(sp, H, r);
        var cost = i * 260 + (cv ? coverCost(cv) : 0) + Math.hypot(sp.x - fly.x, sp.y - fly.y) * 0.12 + (mode === 'reach' ? reach * 3 : 0);
        if (cardR) cost += ov(b, cardR) * 3;           // the tour card is where your finger is: he does not stand under it
        sp.kind = k; sp.cost = cost; sp.reach = reach;
        if (dbg) log_.push(k + ':' + (why || (cv.hard ? 'hard(' + ((cv.what && (cv.what.getAttribute('data-luca') || cv.what.tagName)) || '') + ')' : Math.round(cost))));
        if (why) return;
        if (cv.hard) { if (mode === 'reach' && reach <= maxR && (!soft || cv.hard < soft.hard || cv.hard === soft.hard && cost < soft.cost)) { soft = sp; soft.hard = cv.hard; } return; }
        if (mode === 'reach' && reach > maxR) { if (!far || cost < far.cost) far = sp; return; }
        if (!best || cost < best.cost) best = sp;
      });
      // a control he must press: the cleanest spot in reach; if every spot in reach covers something, the least covered
      // one, for the moment of the tap only (he moves off afterwards); if none is in reach, a clean spot and a remote tap
      // a clean spot a little out of reach (a remote tap: the spark flies from his finger) beats one that covers other
      // controls (header links next to the one he presses): he never stands on what you might want to tap next
      var pick = best;
      if (!pick && mode === 'reach') {
        if (far && (!soft || far.reach <= maxR + (phone() ? 60 : 90))) pick = far;
        else if (soft) { soft.transient = true; pick = soft; }
      }
      if (!pick && mode !== 'reach' && !z) {
        // a full-width figure or row (a phone's heat map): the spot over or under it is taken by its tabs or its title,
        // so slide that spot sideways to the first clean patch (beside the tabs, over the map's corner)
        var altK = ['above', 'under', 'below'];
        for (var ak = 0; ak < altK.length && !pick; ak++) {
          var asp = spotAt(altK[ak], r, H, null); if (!asp) continue;
          var Wa = H * 240 / 270, lim = Math.max(r.width / 2 + 40, 160);
          for (var adx = 0; adx <= lim * 2 && !pick; adx += 34) {
            var aox = (adx / 34 % 2 ? 1 : -1) * Math.ceil(adx / 68) * 34, ax = asp.x + aox;
            if (ax < Wa / 2 + 6 || ax > innerWidth - Wa / 2 - 6) continue;
            var ab = bodyBox(ax, asp.y, H, asp.pose);
            if (ab.top < Math.max(2, headerBottom() + 2) || ab.bottom > innerHeight - 2) continue;
            if (zoneHit(ab, 4) > 0 || (pr && ov(ab, pr) > 0) || ov({ left: ax - Wa * 0.45, top: ab.top, right: ax + Wa * 0.45, bottom: ab.bottom }, r) > (r.width * r.height < 6000 ? 0 : area(ab) * 0.03) || (cardR && ov(ab, cardR) > 0)) continue;
            var acv = cover(solidBox(ax, asp.y, H, asp.pose), { skip: e, padX: padX(H) });
            if (clean(acv) && acv.text <= 2) { asp.x = ax; asp.kind = altK[ak]; asp.off = { dx: aox, dy: 0 }; pick = asp; }
          }
        }
        if (dbg) log_.push('alt:' + (pick ? pick.kind + '@' + Math.round(pick.x) : 'none'));
      }
      // nothing clean around it (or around the popover it sits in): the floor below it, if that is clear
      // scan the floor under it, centre first, then outwards (past a corner widget or a card)
      var floorPick = function () {
        var fl = spotAt('floor', r, SIZE('home'), null), Wf = fl.size * 240 / 270, cx0 = fl.x, reachX = Math.max(r.width / 2 + 160, 220), got = null;
        for (var dx = 0; dx <= reachX && !got; dx += 32) {
          for (var sg = -1; sg <= 1 && !got; sg += 2) {
            var fx = clamp(cx0 + sg * dx, Wf / 2 + 8, innerWidth - Wf / 2 - 8), fb = bodyBox(fx, fl.y, fl.size, 'front');
            // idle-clean, like a home spot: his whole drawn figure on no control, panel heading or headline (else he
            // stays where he is and shows it with the ring)
            var fdx = { left: fx - Wf * 0.42, top: fb.top, right: fx + Wf * 0.42, bottom: fb.bottom };
            if (!zoneHit(fb, 4) && !(pr && ov(fb, pr) > 0) && ov(fdx, r) <= 0 && homeOK(cover(fdx, { rows: 5, padX: padX(fl.size) }), fdx)) { fl.x = fx; fl.kind = 'floor'; got = fl; }
            if (dx === 0) break;
          }
        }
        if (dbg) log_.push('floor:' + (got ? 'ok' : 'covered'));
        return got;
      };
      // pointing at something in a crowded block (a checkbox among its labels): a clean patch of page further along
      // the same band (beside an order summary, in an empty column) beats the floor; he points across to it
      var wideScan = function () {
        if (mode === 'reach' || z) return null;
        var Ww = H * 240 / 270, cy = clamp(r.top + Math.min(r.height, 80) / 2 + H * 0.42, Math.max(headerBottom(), 0) + H + 8, innerHeight - 8);
        var cx = r.left + r.width / 2, cands = [];
        [0, -60, 60, -120, 120].forEach(function (dy) {
          for (var x = Ww * 0.5 + 6; x <= innerWidth - Ww * 0.5 - 6; x += 40) cands.push({ x: x, y: cy + dy, d: Math.abs(x - cx) + Math.abs(dy) * 2 });
        });
        cands.sort(function (a, b) { return a.d - b.d; });
        for (var i = 0; i < cands.length && i < 220; i++) {
          var c = cands[i], wb = bodyBox(c.x, c.y, H, 'front');
          if (wb.top < Math.max(headerBottom(), 0) + 4 || wb.bottom > innerHeight - 4) continue;
          if (zoneHit(wb, 4) > 0 || (pr && ov(wb, pr) > 0) || ov(wb, r) > 0 || (cardR && ov(wb, cardR) > 0)) continue;
          // the whole drawn figure (hair, board) is checked, not just his core: a section's number badge by the edge counts
          var fbx = { left: c.x - Ww * 0.42, top: wb.top, right: c.x + Ww * 0.42, bottom: wb.bottom }, wc = cover(fbx, { rows: 6, cols: 6 });
          if (clean(wc) && wc.text <= 1 && !wc.ctl && inkOver(fbx) <= (fbx.right - fbx.left) * (fbx.bottom - fbx.top) * 0.02) { if (dbg) log_.push('wide:' + Math.round(c.x) + ',' + Math.round(c.y)); return { x: c.x, y: c.y, pose: 'front', size: H, kind: 'wide', off: { dx: c.x - cx, dy: c.y - (r.top + r.height / 2) } }; }
        }
        return null;
      };
      if (!pick) pick = wideScan() || floorPick();
      // beside a popover or a drawer he may land on the words around it (a heading, its paragraph): slide out along the
      // free side to the nearest clean patch (kept as an offset, so he still follows the popover if the page moves)
      // the same for an ordinary spot that lands on a heading or a number (a form's section title, a stat): he slides
      // to the nearest clean patch within pointing range (a seat slides along its edge only)
      var zoneK = pick && /^zone/.test(pick.kind) && z, slideK = pick && !z && mode !== 'reach' && pick.kind !== 'floor' && !pick.transient;
      if (zoneK || slideK) {
        var cv0 = cover(solidBox(pick.x, pick.y, H, pick.pose), { skip: e, padX: padX(H) });
        if (cv0.text > (zoneK ? 0 : 2) || cv0.num || cv0.big) {
          var bestOff = null, bestC = coverCost(cv0), sx = pick.kind === 'zoneL' ? -1 : 1, sit = pick.pose === 'sit';
          var dys = sit ? [0] : zoneK ? (pick.kind === 'zoneB' ? [0, 24, 48] : [0, -40, -80, 40, -120, 80]) : [0, -40, -80, -120, -160, 40, 80];
          var span = sit ? Math.max(0, r.width / 2 - H * 0.3) : zoneK ? 340 : 170;
          for (var dy = 0; dy < dys.length; dy++) {
            for (var ddx = 0; ddx <= span * (zoneK ? 1 : 2); ddx += 34) {
              var ox = zoneK && pick.kind !== 'zoneB' ? sx * ddx : (ddx / 34 % 2 ? 1 : -1) * Math.ceil(ddx / 68) * 34;
              var qx = pick.x + ox, qy = pick.y + dys[dy];
              if (!ddx && !dys[dy]) continue;
              var qb = bodyBox(qx, qy, H, pick.pose), Wq = H * 240 / 270;
              // his whole drawn figure stays on screen (a phone popover's slim side margin is the one exception)
              if ((zoneK && phone() ? (qb.left < 4 || qb.right > innerWidth - 4) : (qx - Wq * 0.45 < 2 || qx + Wq * 0.45 > innerWidth - 2)) || qb.top < headerBottom() + 4 || qb.bottom > innerHeight - 4) continue;
              if (zoneHit(qb, 4) > 0 || (pr && ov(qb, pr) > 0)) continue;
              // never onto what he shows you: his whole drawn figure (board and hair too) stays off a small target
              // (a checkbox), and covers no more than a sliver of a big one
              if (!sit && ov({ left: qx - Wq * 0.45, top: qb.top, right: qx + Wq * 0.45, bottom: qb.bottom }, r) > (r.width * r.height < 6000 ? 0 : area(qb) * 0.06)) continue;
              if (cardR && ov(qb, cardR) > 0) continue;
              var qc = cover(solidBox(qx, qy, H, pick.pose), { skip: e, padX: padX(H) });
              if (qc.hard) continue;
              var qcost = coverCost(qc) + Math.hypot(ox, dys[dy]) * 0.9;
              if (qcost < bestC) { bestC = qcost; bestOff = { dx: ox, dy: dys[dy] }; }
            }
          }
          if (bestOff) { pick.x += bestOff.dx; pick.y += bestOff.dy; pick.off = bestOff; if (dbg) log_.push('slide:' + bestOff.dx + ',' + bestOff.dy); }
          // an ordinary spot that is still on words or numbers after sliding (a bid card's neighbour in a tight grid):
          // not there. The floor under it, else nowhere (he shows it from where he is, with the ring)
          if (slideK || zoneK) {
            var cvS = cover(solidBox(pick.x, pick.y, H, pick.pose), { skip: e, padX: padX(H) });
            // a phone has no spare column: a slid spot still on a paragraph's words (a dense form) is no spot at all
            var Wd = H * 240 / 270, bS = bodyBox(pick.x, pick.y, H, pick.pose), dS = { left: pick.x - Wd * 0.42, top: bS.top, right: pick.x + Wd * 0.42, bottom: bS.bottom };
            var inkyS = slideK && phone() && inkOver(dS) > (dS.right - dS.left) * (dS.bottom - dS.top) * 0.04;
            if (!clean(cvS) || cvS.text > 2 || inkyS) { if (dbg) log_.push('slide:dirty' + (inkyS ? ':ink' : '')); pick = wideScan() || floorPick(); }
          }
        }
      }
      return dbg ? { pick: pick && pick.kind, all: log_ } : pick;
    }
    // follows the element while the page scrolls; null once it has left view (he then lets go)
    function liveSpot(e, kind, H, off) {
      var fixed = pinned(e);         // a header control or a sticky bar never scrolls away: only the page under it does
      return function () {
        if (!e.isConnected) return null;
        var r = e.getBoundingClientRect(), hb = fixed ? 0 : headerBottom();
        if (fixed) { if (r.width < 2 || r.bottom < 0 || r.top > innerHeight) return null; }
        else if (/^perch/.test(kind)) { if (r.top < hb + 4 || r.top > innerHeight - 8 || r.bottom < 0) return null; }
        else if (r.bottom < hb + 24 || r.top > innerHeight - 24) return null;
        var q = spotAt(kind, r, H || SIZE('perch'), inZone(e));
        if (!q) return null;
        if (off) { q.x += off.dx; q.y += off.dy; }
        if (q.y > floorY()) q.y = floorY();
        return q;
      };
    }

    /* ================= motion: trips, taps, pointing, the drop ================= */
    var peekTimer = 0;
    function peek(on, hold) {                       // phones: shrink the sheet while he shows you something
      clearTimeout(peekTimer);
      panel.classList.toggle('is-peek', !!on && phone() && isOpen());
      if (on && !hold) peekTimer = setTimeout(function () { if (!agentBusy && !tourState) panel.classList.remove('is-peek'); }, 6500);
      if (isOpen()) setTimeout(placePanel, 0);
    }
    var tripTok = 0;
    function modeFor(o) {
      var why = o.why || '', how = o.how || 'auto';
      if (why === 'tap' || why === 'type') return 'reach';
      if (why === 'hover') return 'figure';
      if (why === 'point' || why === 'follow' || why === 'page') return 'beside';
      if (how === 'perch' || how === 'hang') return 'perch';
      return 'perch';
    }
    // body.travelTo: an element (or a follow-mode rect beside one): go next to it, anywhere on the page
    function bodyTravel(t, o) {
      o = o || {};
      if (gateOn || !started) return Promise.resolve(false);
      var e = isEl(t) ? t : (o.near && isEl(o.near) ? o.near : (t && isEl(t.beside) ? t.beside : null));
      trace('travel', { why: o.why || '', how: o.how || 'auto', el: e ? (keyOf(e) || e.tagName) : 'rect' });
      // a tour moving on under a menu the visitor just opened: the menu stays where it is (he flies off without it),
      // so what they are typing is not snatched away; anything else he sets off to do closes it
      if (menuOpen) { if (tourState && listenState === 'off' && menuEngaged()) menuPinned = true; else closeMenu({ keep: true }); }
      hideTag();
      if (phone() && isOpen() && !docked) peek(true, agentBusy || !!tourState);
      if (!e) return rectTravel(t, o);
      var mode = modeFor(o);
      if (mode === 'perch' && smallControl(e)) mode = 'beside';      // never stand on a field or a button: beside it
      return visitEl(e, mode, o);
    }
    function visitEl(e, mode, o) {
      o = o || {};
      if (!e || !e.isConnected || dragging) return Promise.resolve(false);
      if (figHidden && where !== 'home' && where !== 'seat') setHidden(false);
      var tok = ++tripTok;
      busy++; lastAct = now();
      var finish = function (v) { busy = Math.max(0, busy - 1); lastAct = now(); return v; };
      // the agent has already scrolled its target into view (and follow mode must never scroll the page)
      return (agentBusy || o.why ? Promise.resolve() : ensureVisible(e)).then(function () {
        if (tok !== tripTok) return false;
        return clearOf(e, tok);         // a drawer the agent just closed may still be fading out over it
      }).then(function () {
        if (tok !== tripTok) return false;
        return roomAbove(e, mode, o);
      }).then(function (sp) {
        if (sp === false || tok !== tripTok) return false;
        if (obscured(e) && !inZone(e)) { aimAt(e, 1800); return false; }    // behind a scrim: nothing to stand by
        if (!sp) {
          // no clean spot by it: he points from where he is, unless where he is has gone bad (a popover opened over him,
          // or he stands on a control): then home, so the visitor can reach what he is pointing at
          if (where === 'away' || where === 'floor') {
            var bn = bodyNow();
            var cvb = cover(bn, { rows: 5, skip: e, hardSkip: true });
            if (zoneHit(bn, 2) > 0 || !clean(cvb) || cvb.text > 2) { trace('travel', { stay: false, home: true }); return goHome().then(function () { if (e.isConnected) aimAt(e, 2600); return 'home'; }); }
          }
          trace('travel', { stay: true }); aimAt(e, 2600); return 'stay';
        }
        if (figHidden) setHidden(false);
        sizeT = sp.size; where = 'away'; awayEl = e; clearTimeout(awayTimer); letGoAt = 0;
        var fn = sp.kind === 'floor' ? null : liveSpot(e, sp.kind, sp.size, sp.off);
        awayFn = fn; awayPinned = pinned(e);
        var speed = agentBusy || tourState ? 1.45 : 1.15;
        return travel(sp, { to: fn ? function () { var q = fn(); return q ? { x: q.x, y: q.y } : null; } : null, stick: !!fn, how: o.how, speed: speed,
          walkMax: agentBusy ? (phone() ? 150 : 230) : null }).then(function (ok) {
          if (!ok || tok !== tripTok) return false;
          var q = fn ? fn() : sp; fly.rest((q || sp).pose, (q || sp).face);
          if (sp.kind === 'floor') awayEl = null;
          transientSpot = sp.transient ? e : null;
          aimAt(e, 2200);
          var following = o.why === 'follow' || o.why === 'page';
          if (!agentBusy && !tourState) homeLater(following ? 26000 : isOpen() ? 7000 : 11000);
          return true;
        });
      }).then(finish, function () { return finish(false); });
    }
    // wait (up to ~0.9 s) for a closing drawer's scrim to clear off the target; resolves either way
    function clearOf(e, tok) {
      if (!obscured(e) || inZone(e)) return Promise.resolve();
      return new Promise(function (res) {
        var t0 = now();
        (function poll() {
          if (tok !== tripTok || !obscured(e) || now() - t0 > 900) return res();
          setTimeout(poll, 90);
        })();
      });
    }
    function rectTravel(rc, o) {       // a bare spot (follow mode's pointer position): float there if it is clear
      var x = (rc && (rc.x != null ? rc.x : rc.left)) || innerWidth / 2, y = (rc && (rc.y != null ? rc.y : rc.top)) || innerHeight / 2;
      var H = SIZE('perch'), W = H * 240 / 270;
      var sp = { x: clamp(x + W * 0.5, W / 2 + 8, viewW() - W / 2 - 8), y: clamp(y + H * 0.5, H + 8, innerHeight - 8), pose: 'front', size: H };
      var b = bodyBox(sp.x, sp.y, H, 'front');
      if (zoneHit(b, 4) || cover(b, { rows: 5 }).hard) { sp = { x: sp.x, y: floorY(), pose: 'front', size: SIZE('home'), ground: true }; b = bodyBox(sp.x, sp.y, sp.size, 'front'); if (zoneHit(b, 4) || cover(b, { rows: 5 }).hard) return goHome(); }
      sizeT = sp.size; where = 'away'; awayEl = null;
      return travel(sp, { how: o.how }).then(function (ok) { if (ok) homeLater(9000); return ok; });
    }
    var transientSpot = null;
    // the ledge he sat on left view: let go and drop to the floor (during a plan he hovers a beat: the next trip is coming)
    var letGoAt = 0;
    function letGo() {
      if (!letGoAt) { letGoAt = now(); fly.track(null); }
      if (agentBusy && now() - letGoAt < 900) return;
      letGoAt = 0;
      dropToFloor();
    }
    function dropToFloor() {
      awayEl = null; awayFn = null; rig.point(null); clearTimeout(awayTimer); aimFn = null;
      var H = fly.H, W = H * 240 / 270, y = floorY(), x = clamp(fly.x, W / 2 + 8, innerWidth - W / 2 - 8);
      // land where nothing would be covered (no zone, the panel, a control or a figure), as close as possible
      var best = null, okZone = null, pb = panelBox();
      for (var d = 0; d <= innerWidth; d += 36) {
        for (var sgn = -1; sgn <= 1; sgn += 2) {
          var cx = clamp(x + sgn * d, W / 2 + 8, innerWidth - W / 2 - 8), b = bodyBox(cx, y, H, 'front');
          if (!zoneHit(b, 6) && !(pb && ov(b, pb) > 0)) {
            if (okZone == null) okZone = cx;
            var cv = cover(b, { rows: 4 });
            if (clean(cv)) { best = cx; break; }
          }
          if (d === 0) break;
        }
        if (best != null) break;
      }
      var dirty = best == null;
      if (dirty) best = okZone;
      if (best == null) { goHome(); return; }
      where = 'drop'; trace('drop', { x: Math.round(best), clean: !dirty });
      if (Math.abs(fly.y - y) < 24) { where = 'floor'; fly.grounded = true; if (dirty && !agentBusy && !tourState) goHome(); else homeLater(1600); return; }
      fly.fallTo(best, y, { land: 'front' }).then(function (ok) {
        if (!ok || where !== 'drop') return;
        where = 'floor';
        rig.mood('happy', 1600);
        if (dirty) { if (!agentBusy && !tourState && !dragging) goHome(); else homeLater(500); return; }   // landed on something: off it at once
        setTimeout(function () { if (where === 'floor' && !agentBusy) rig.gesture('lookaround'); }, 420);
        homeLater(2400);
      });
    }
    var aimTimer = 0, aimFn = null, lookHold = 0;
    function aimAt(e, ms) {
      clearTimeout(aimTimer);
      var upd = function () {
        if (!e.isConnected) return;
        var r = e.getBoundingClientRect(), sh = fly.pt(140, 160);
        var cx = clamp(sh.x, r.left + 12, r.right - 12), cy = clamp(sh.y, r.top + 12, r.bottom - 12);
        if (Math.abs(cx - sh.x) < 30 && Math.abs(cy - sh.y) < 30) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
        rig.point(cx - sh.x, cy - sh.y);
      };
      upd(); aimFn = upd;
      aimTimer = setTimeout(function () { aimFn = null; rig.point(null); }, ms || 2400);
    }
    function lookTo(e) {
      if (!e || !e.getBoundingClientRect) return;
      var r = e.getBoundingClientRect(), h = fly.pt(120, 92);
      rig.lookAt(r.left + r.width / 2 - h.x, r.top + Math.min(r.height, 80) / 2 - h.y); lookHold = now() + 2600;
    }
    function emote(m) {
      rig.mood(m || 'neutral');
      var gest = { happy: 'hop', excited: 'cheer', proud: 'thumbs', thinking: 'think', apologetic: 'scratch', concerned: 'shrug', firm: 'nod' }[m];
      if (gest && !dragging && !fly.busy()) rig.gesture(gest);
    }
    // body.tap: a visible reach and press. Resolves at the moment his finger meets it (the agent then clicks + ripples)
    function tapAnim(e) {
      if (!e || !e.getBoundingClientRect || gateOn) return Promise.resolve();
      lastAct = now(); holdUntil = now() + 2400; lastTapAt = now(); tapGuard = now() + 1400;
      var r = e.getBoundingClientRect(), H = fly.H, s = H / 270;
      var sh = { x: fly.x, y: fly.y - (SHOULDER[rig.poseName] || 90) * s };
      var q = aimPt(r, sh);
      var dx = q.x - sh.x, dy = q.y - sh.y, d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
      var reach = armLen(H), lunge = clamp(d - reach + 4, 0, maxLunge());
      trace('tap', { el: keyOf(e) || e.tagName, d: Math.round(d), lunge: Math.round(lunge) });
      rig.point(dx, dy); lookTo(e); aimFn = null; clearTimeout(aimTimer);
      // once pressed: a spot that had to cover something for the tap (or a pinned header link, which leaves him over its
      // neighbours) is left at once for a clean one beside it, else home
      var was = transientSpot === e; transientSpot = null;
      function moveOff() {
        setTimeout(function () {
          if (where !== 'away' || fly.busy() || dragging || !awayEl) return;
          if (was && awayEl === e || cover(bodyNow(), { rows: 5 }).hard) relocate(awayEl);
        }, 900);
      }
      if (figHidden || R()) {      // out of sight, or reduced motion: no lunge, a still point and a spark
        spark(q.x, q.y, true);
        return sleep(R() ? 140 : 60).then(function () { setTimeout(function () { rig.point(null); }, 900); moveOff(); });
      }
      var remote = d > reach + maxLunge() + 6;
      if (remote) {                  // he can't reach it (it sits in a drawer): a spark flies from his finger to it
        var tip = { x: sh.x + ux * reach * 0.95, y: sh.y + uy * reach * 0.95 };
        rig.gesture('nod');
        return sleep(160).then(function () { return zap(tip, q); }).then(function () { setTimeout(function () { rig.point(null); }, 700); moveOff(); });
      }
      return new Promise(function (resolve) {
        var t0 = now(), T1 = 230, T2 = 90, T3 = 280, hit_ = false, lx = 0, ly = 0;
        (function stepT() {
          var t = now() - t0, k;
          if (t < T1) { k = 1 - Math.pow(1 - t / T1, 3); }
          else if (t < T1 + T2) { k = 1 + 0.12 * Math.sin(Math.PI * (t - T1) / T2); if (!hit_) { hit_ = true; contact(); } }
          else if (t < T1 + T2 + T3) { k = 1 - easeIO((t - T1 - T2) / T3); }
          else { art.style.transform = ''; setTimeout(function () { rig.point(null); }, 520); return; }
          lx = ux * lunge * k; ly = uy * lunge * k;
          art.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px,0) rotate(' + (ux * 4 * Math.min(1, k)).toFixed(2) + 'deg)';
          requestAnimationFrame(stepT);
        })();
        function contact() {
          var tip = { x: sh.x + ux * (reach + lunge), y: sh.y + uy * (reach + lunge) };
          spark(clamp(tip.x, r.left, r.right), clamp(tip.y, r.top, r.bottom), false);
          fly.crouchKick = 0.35;
          resolve();
        }
      }).then(moveOff);
    }
    function easeIO(t) { return -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2; }
    function spark(x, y, soft) {
      var d = el('i', 'l2-press' + (soft ? ' is-soft' : ''));
      d.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      fxLayer.appendChild(d); setTimeout(function () { d.remove(); }, 700);
    }
    function zap(a, b) {
      return new Promise(function (res) {
        var d = el('i', 'l2-zap'); fxLayer.appendChild(d);
        var t0 = now(), T = clamp(Math.hypot(b.x - a.x, b.y - a.y) * 0.9, 180, 420);
        (function f() {
          var u = clamp((now() - t0) / T, 0, 1), e = u * u * (3 - 2 * u);
          var x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e - Math.sin(Math.PI * u) * 26;
          d.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + (1 - 0.35 * u).toFixed(2) + ')';
          trail.emit(x, y, 0.5, 0.4);
          if (u < 1) return requestAnimationFrame(f);
          d.remove(); spark(b.x, b.y, false); res();
        })();
      });
    }
    // he just pressed something that changed the page (a nav link, "Explore vendors", a drawer link): the spot he
    // pressed from now sits on the new page's content (its filter bar, its header). He leaves it at once for the new
    // page's heading, the way a concierge steps in after you, else home. A plan's next trip supersedes this one.
    var lastTapAt = 0, arriveT = 0, tapGuard = 0;
    function pageHeading() {
      var m = document.querySelector('main') || document.body, hs = m.querySelectorAll('h1,[data-luca-heading]');
      for (var i = 0; i < hs.length; i++) {
        var h = hs[i]; if (root.contains(h) || !visible(h)) continue;
        var r = h.getBoundingClientRect(); if (r.bottom > headerBottom() + 10 && r.top < innerHeight - 60) return h;
      }
      return null;
    }
    function arrive(n, w) {
      n = n || 0; w = w || 0;
      if (!started || gateOn || dragging || tourState || (where !== 'away' && where !== 'floor')) return;   // a tour places him itself
      // a plan still running (its next step may point at something right here), or the end of his lunge: let it finish
      // first; a trip it starts lands him somewhere real, and then there is nothing left to do here
      if (agentBusy || fly.busy()) { if (w < 16) { clearTimeout(arriveT); arriveT = setTimeout(function () { arrive(n, w + 1); }, 150); } return; }
      var stale = !awayEl || !awayEl.isConnected || awayPinned || inZone(awayEl);
      if (!stale && !cover(bodyNow(), { rows: 5 }).hard) return;      // still beside something real on the new page, clean
      var h = pageHeading();
      // the new page may still be rendering or scrolling to the top: look again for a moment before giving up on it
      if (!h && n < 4) { clearTimeout(arriveT); arriveT = setTimeout(function () { arrive(n + 1, w); }, 220); return; }
      trace('arrive', { to: h ? 'heading' : 'home', n: n });
      if (!h) { goHome(); return; }
      var p = visitEl(h, 'beside', { why: 'page' }), my = tripTok;
      p.then(function (ok) { if (ok !== true && my === tripTok && !fly.busy() && !dragging && where !== 'home' && where !== 'seat') goHome(); });
    }
    function relocate(e) {     // off a spot he only used for a tap: the nearest clean spot beside it, else home
      // a header control is done with once pressed (the page under it changed): straight home
      var sp = e && e.isConnected && e.getBoundingClientRect().width > 2 && !pinned(e) ? spotFor(e, 'beside') : null;
      trace('relocate', { to: sp ? sp.kind : 'home' });
      if (!sp) { goHome(); return; }
      sizeT = sp.size;
      if (sp.kind === 'floor') { awayFn = null; travel(sp, { speed: 1.3 }); return; }
      var fn = liveSpot(e, sp.kind, sp.size, sp.off);
      awayFn = fn; awayPinned = pinned(e);
      travel(sp, { to: function () { var q = fn(); return q ? { x: q.x, y: q.y } : null; }, stick: true, speed: 1.3 });
    }
    function bodyPoint(e) {
      if (!e || !e.getBoundingClientRect || gateOn) return;
      lastAct = now(); holdUntil = now() + 2600;
      aimAt(e, 2800); lookTo(e);
      if (!fly.busy() && !dragging) rig.mood('happy', 1800);
    }
    function bodyIdle() {
      rig.point(null); aimFn = null; art.style.transform = '';
      if (where === 'away' || where === 'floor' || where === 'stroll') goHome();
    }

    /* ================= effects: highlight ring, scan sweep + beam ================= */
    var fx = [];   // {el, target, until, kind}
    function ringable(e) { return !!e && !inZone(e) && !obscured(e); }     // never ring a covered target or an open drawer
    function ring(target, ms) {
      if (!ringable(target)) return;
      var d = el('div', 'l2-ring'); fxLayer.appendChild(d);
      fx.push({ el: d, target: target, until: now() + (ms || 2600), kind: 'ring' });
    }
    function scan(target, ms) {
      ms = ms || 1700;
      if (ringable(target)) {
        var d = el('div', 'l2-scan', '<i class="l2-scan-line"></i><i class="l2-scan-grid"></i><b class="l2-scan-tag">Scanning…</b>');
        var beam = el('div', 'l2-beam');
        fxLayer.appendChild(d); fxLayer.appendChild(beam);
        fx.push({ el: d, target: target, until: now() + ms, kind: 'scan' });
        fx.push({ el: beam, target: target, until: now() + ms - 150, kind: 'beam' });
      }
      rig.hold('scan'); rig.mood('thinking', ms);
      return sleep(ms).then(function () { rig.hold(null); });
    }
    var fxCheck = 0;
    function updateFx(t) {
      var check = t - fxCheck > 240; if (check) fxCheck = t;
      for (var i = fx.length - 1; i >= 0; i--) {
        var f = fx[i], e = f.target;
        if (t > f.until || !e.isConnected) {
          f.el.classList.add('is-out');
          (function (n) { setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 320); })(f.el);
          fx.splice(i, 1); continue;
        }
        if (check) f.el.classList.toggle('is-covered', !ringable(e));
        var r = e.getBoundingClientRect();
        if (f.kind === 'beam') {
          var a = fly.pt(rig.ch.turn[0] * 15 + 120, 96), cx = r.left + r.width / 2, cy = r.top + Math.min(r.height, 200) / 2;
          var dx = cx - a.x, dy = cy - a.y, len = Math.sqrt(dx * dx + dy * dy), span = clamp(Math.min(r.width, r.height) * 0.8, 40, 260);
          f.el.style.cssText = 'left:' + a.x.toFixed(1) + 'px;top:' + (a.y - span / 2).toFixed(1) + 'px;width:' + len.toFixed(1) + 'px;height:' + span.toFixed(1) + 'px;transform:rotate(' + Math.atan2(dy, dx).toFixed(4) + 'rad)';
        } else {
          var pad = f.kind === 'ring' ? 6 : 0;
          f.el.style.cssText = 'left:' + (r.left - pad).toFixed(1) + 'px;top:' + (r.top - pad).toFixed(1) + 'px;width:' + (r.width + pad * 2).toFixed(1) + 'px;height:' + (r.height + pad * 2).toFixed(1) + 'px;' +
            'border-radius:' + (parseFloat(getComputedStyle(e).borderTopLeftRadius) + pad || 10) + 'px';
        }
      }
    }

    /* ================= panel ================= */
    var docked = false, logReady = false;
    function isOpen() { return panel.classList.contains('is-open'); }
    function panelLive() { return isOpen() && !docked && !panel.classList.contains('is-bidpeek') && !panel.classList.contains('is-peek'); }   // the full chat is on screen
    function bidRoute() { return !!(window.GreyPage && GreyPage.route === 'bid'); }
    var peekOverride = false, peekRoute = '', dockOverride = false;
    // C1: the panel never covers a no-go zone. Desktop: step left of a drawer, or sit above a bottom bar. Phone: the sheet
    // rides above the switcher pill or an action bar. No room at all: dock (hidden, comes back by itself when there is room).
    var place = null;
    function placePanel() {
      if (!isOpen()) return;
      var route = (window.GreyPage && GreyPage.route) || '';
      if (route !== peekRoute) { peekRoute = route; peekOverride = false; dockOverride = false; }
      var wantPeek = bidRoute() && !peekOverride;
      if (wantPeek !== panel.classList.contains('is-bidpeek')) {
        panel.classList.toggle('is-bidpeek', wantPeek);
        if (!wantPeek) scrollLog(true);
      }
      expandBtn.hidden = !wantPeek;
      var wasSlim = panel.classList.contains('is-slim');
      if (wasSlim) panel.classList.remove('is-slim');
      var vw = innerWidth, vh = innerHeight, ph = phone(), w = ph ? vw : panel.offsetWidth || 408;
      var cssMax = ph ? (panel.classList.contains('is-peek') ? vh * 0.34 : Math.min(vh * 0.7, 600)) : Math.min(610, vh - 150);
      var h = Math.min(cssMax, (panel.offsetHeight || 320) - log.clientHeight + log.scrollHeight);
      var R0 = ph ? 0 : 20, B0 = ph ? 0 : 20;
      var rect = function (c, hh) { return { left: ph ? c.inset : vw - c.right - w, right: vw - c.right - (ph ? c.inset : 0), top: vh - c.bottom - hh, bottom: vh - c.bottom }; };
      var zs = Z();
      var bottoms = [{ bottom: B0, maxH: null, inset: 0 }];
      zs.forEach(function (z) {
        if (z.top < vh * 0.3) return;
        bottoms.push({ bottom: Math.round(vh - z.top + (ph ? 8 : 12)), maxH: Math.round(Math.min(cssMax, z.top - (ph ? 8 : 12) - (ph ? 70 : 96))), inset: ph ? 8 : 0 });
      });
      var rights = [R0]; if (!ph) for (var rx = R0 + 40; vw - rx - w >= 8; rx += 40) rights.push(rx);
      var soft = [];
      if (wantPeek) Array.prototype.forEach.call(document.querySelectorAll('[data-luca^="bid:"]'), function (e) { if (!root.contains(e)) { var q = e.getBoundingClientRect(); if (q.width > 2 && q.bottom > 0 && q.top < vh) soft.push(q); } });
      function pick(hNat, minH) {
        var best = null, keep = null;
        rights.forEach(function (right) {
          bottoms.forEach(function (bt) {
            var c = { right: right, bottom: bt.bottom, maxH: bt.maxH, inset: bt.inset, soft: 0 };
            var hh = c.maxH != null ? Math.min(hNat, c.maxH) : hNat;
            if (c.maxH != null && c.maxH < minH) return;
            var rr = rect(c, hh);
            if (rr.left < (ph ? 0 : 8) || rr.top < 56 || zoneHit(rr, 2) > 0) return;
            for (var i = 0; i < soft.length; i++) c.soft += ov(rr, soft[i]) / 40;
            c.cost = (right - R0) + (c.bottom - B0) * 1.4 + c.soft;
            if (!best || c.cost < best.cost) best = c;
            if (place && place.right === c.right && place.bottom === c.bottom && place.inset === c.inset) keep = c;
          });
        });
        return keep && best && keep.cost <= best.cost + 160 ? keep : best;
      }
      var res = pick(h, wantPeek ? 110 : (ph ? 140 : 260)), slim = false;
      if (wantPeek && (!res || res.soft > 0)) {
        panel.classList.add('is-slim');
        var r2 = pick(panel.offsetHeight || 64, 40);
        if (r2 && (!res || r2.soft < res.soft * (wasSlim ? 0.9 : 0.6))) { res = r2; slim = true; }
      }
      panel.classList.toggle('is-slim', slim);
      if (dockOverride || (!res && document.activeElement === input && !docked)) res = res || { right: R0, bottom: B0, maxH: null, inset: 0 };
      // what he is showing you (the figure he explains, the control he points at or leaves for you to tap, the agent's
      // ring) is never under the chat: the panel steps aside (docked) and comes back once he is done there. On a desktop
      // a visitor typing in the panel keeps it
      if (res && !dockOverride && !(document.activeElement === input && !ph)) {
        var hh = slim ? (panel.offsetHeight || 64) : (res.maxH != null ? Math.min(h, res.maxH) : h);
        if (focusHit(rect(res, hh))) { res = null; trace('panel', { dock: 'focus' }); }
      }
      setDocked(!res);
      if (!res) return;
      place = res;
      var set = function (prop, v) { if (panel.style[prop] !== v) panel.style[prop] = v; };
      set('right', ph ? (res.inset ? res.inset + 'px' : '') : (res.right === R0 ? '' : res.right + 'px'));
      set('left', ph && res.inset ? res.inset + 'px' : '');
      set('bottom', res.bottom === B0 ? '' : res.bottom + 'px');
      set('maxHeight', res.maxH != null ? res.maxH + 'px' : '');
      panel.classList.toggle('is-lifted', ph && !!res.inset);
      fitSub();
    }
    function fitSub() {        // "Personal shopper · Scout" never shows cut off: in a narrow header it is just "Personal shopper"
      if (!isOpen() || panel.classList.contains('is-saying')) return;
      panel.classList.remove('is-tight');
      var line = subLine.parentNode;
      if (line && line.scrollWidth > line.clientWidth + 1) panel.classList.add('is-tight');
    }
    function focusRects() {
      var out = [], vh = innerHeight;
      if ((where === 'away' || where === 'floor') && awayEl && awayEl.isConnected && !pinned(awayEl)) {
        var r = awayEl.getBoundingClientRect(); if (r.width > 2 && r.bottom > 0 && r.top < vh) out.push(r);
      }
      var rl = document.querySelectorAll('.luca-ring');
      for (var i = 0; i < rl.length; i++) {
        var q = rl[i].getBoundingClientRect();
        if (q.width > 2 && q.bottom > 0 && q.top < vh && +getComputedStyle(rl[i]).opacity > 0.05) out.push(q);
      }
      return out;
    }
    function focusHit(pr) {
      var fr = focusRects();
      for (var i = 0; i < fr.length; i++) { var f = fr[i]; if (ov(pr, f) > Math.min(area(f) * 0.12, 600)) return true; }
      return false;
    }
    function setDocked(on) {
      if (on === docked) return;
      docked = on; panel.classList.toggle('is-docked', on);
      if ('inert' in panel) panel.inert = on;
      if (on && panel.contains(document.activeElement)) { try { hit.focus({ preventScroll: true }); } catch (e) { /* hidden */ } }
      if (!tourState && !dragging && where !== 'away') needHome = true;
    }
    var returnFocus = null;
    function open(opts) {
      opts = opts || {};
      if (gateOn) return;
      if (menuOpen) closeMenu({ keep: true });
      if (U.min) { U.min = false; saveUI(); }
      if (opts.user) dockOverride = true;          // the visitor asked for the chat: it stays, even beside what he shows
      if (isOpen()) { panel.classList.remove('is-peek'); placePanel(); if (!opts.noFocus) focusPanel(); return; }
      var ae = document.activeElement;
      returnFocus = ae && ae !== document.body && !root.contains(ae) ? ae : null;
      panel.hidden = false; void panel.offsetWidth;
      panel.classList.add('is-open'); root.classList.add('is-open');
      hideBubble(); hideTag(); U.open = true; U.opened = true; saveUI();
      if (!logReady) restore();
      if (!transcript().length) greet();
      placePanel(); attentive();
      if (!tourState && !dragging && !agentBusy && (where !== 'away' || !awayEl)) goHome();
      if (!opts.noFocus) setTimeout(focusPanel, R() ? 0 : 180);
      scrollLog(true);
    }
    function focusPanel() { if (docked) return; if (mqFine.matches) input.focus({ preventScroll: true }); else panel.querySelector('#l2-title').focus({ preventScroll: true }); }
    function close(opts) {
      opts = opts || {};
      if (!isOpen()) return;
      var hadFocus = panel.contains(document.activeElement);
      panel.classList.remove('is-open', 'is-peek'); root.classList.remove('is-open');
      U.open = false; saveUI(); dockOverride = false; setDocked(false); attentive();
      setTimeout(function () { if (!isOpen()) panel.hidden = true; }, R() ? 0 : 260);
      if (!tourState && !dragging && !agentBusy && where !== 'away') goHome();
      if (hadFocus && !opts.noFocus) {
        var tgt = returnFocus && returnFocus.isConnected && visible(returnFocus) ? returnFocus : hit;
        try { tgt.focus({ preventScroll: true }); } catch (e) { hit.focus(); }
      }
      subCaption(null);
    }
    function toggle() {
      if (isOpen() && docked) { dockOverride = true; placePanel(); focusPanel(); goHome(); return; }
      if (isOpen()) close(); else open({ user: true });
    }
    function minimize() {
      U.min = true; saveUI();
      var hadFocus = panel.contains(document.activeElement);
      if (isOpen()) close({ noFocus: true });
      closeMenu({ keep: true });
      hideBubble(); hideTag();
      goHome();
      if (hadFocus) { try { hit.focus({ preventScroll: true }); } catch (e) { /* hidden */ } }
    }
    function scrollLog(instant) { requestAnimationFrame(function () { log.scrollTo({ top: log.scrollHeight, behavior: instant || R() ? 'auto' : 'smooth' }); }); }
    function scrollToMsg(n) {
      requestAnimationFrame(function () {
        if (!n.isConnected) return;
        var lr = log.getBoundingClientRect(), nr = n.getBoundingClientRect();
        if (nr.height > lr.height - 56) {
          var prev = n.previousElementSibling, lead = prev && prev.classList.contains('l2-msg--me') ? Math.min(prev.offsetHeight + 10, 64) : 0;
          log.scrollTo({ top: log.scrollTop + (nr.top - lr.top) - 12 - lead, behavior: R() ? 'auto' : 'smooth' });
        } else scrollLog();
      });
    }
    function msgNode(m) {
      var me_ = m.who === 'user' || m.who === 'me';
      var d = el('div', 'l2-msg l2-msg--' + (me_ ? 'me' : 'luca') + (m.refused ? ' l2-msg--ruo' : ''));
      if (me_) { d.textContent = m.text; }
      else {
        var rich = el('div', 'l2-rich');
        rich.innerHTML = m.html ? m.html : '<p>' + esc(m.text) + '</p>';
        d.appendChild(rich);
      }
      return d;
    }
    function addNode(m, opts) {
      opts = opts || {};
      var n = msgNode(m);
      if (!opts.instant && !R()) n.classList.add('is-new');
      if (typingNode && typingNode.parentNode === log) log.insertBefore(n, typingNode); else log.appendChild(n);
      while (log.childElementCount > 64) log.removeChild(log.firstChild);
      if (m.who === 'luca') scrollToMsg(n); else scrollLog(opts.instant);
      return n;
    }
    var lastLucaText = '';
    function record(who, text, html, chips, extra) {
      if (who === 'luca') lastLucaText = String(text || '');
      pushTurn(turnOf(who, text, html, chips, extra));
      if (logReady) addNode({ who: who, text: text, html: html, refused: extra && extra.refused });
    }
    function restore() {
      log.innerHTML = ''; logReady = true;
      var tr = transcript(), frag = document.createDocumentFragment(), lastL = null;
      tr.forEach(function (m) { frag.appendChild(msgNode(m)); if (m.who === 'luca') lastL = m; });
      log.appendChild(frag);
      var lk = careOf(lastL);       // C4 after a reload or a switch: a care:/guard: reply keeps exactly its own chips
      if (lastL && Array.isArray(lastL.chips)) setChips(lastL.chips, { exact: lk.care || lk.guard || !lastL.chips.length });
      else if (lk.care || lk.guard) setChips([], { exact: true });
      else refreshChips();
      scrollLog(true);
    }
    var typingNode = null;
    function typing(on) {
      if (on && !typingNode && logReady) { typingNode = el('div', 'l2-msg l2-msg--luca l2-typing', '<span class="l2-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="l2-typing-t">Scouting…</span>'); log.appendChild(typingNode); scrollLog(); }
      if (!on && typingNode) { typingNode.remove(); typingNode = null; }
    }
    var chipsNow = [], chipsExact = false;
    // C4: an explicit chip list is shown exactly as given (an empty one shows nothing); nothing is ever appended to it
    function setChips(list, opts) {
      opts = opts || {};
      list = (list || []).filter(Boolean).slice(0, 5);
      chipsNow = list; chipsExact = !!opts.exact;
      chipsBox.innerHTML = list.map(function (c) { return '<button type="button" class="l2-chip" data-l2-chip="' + esc(c) + '">' + esc(c) + '</button>'; }).join('');
      chipsBox.classList.toggle('is-empty', !list.length);
    }
    function refreshChips() {
      var list = null;
      try { list = brain().suggest ? brain().suggest(ctx()) : null; } catch (e) { list = null; }
      setChips(list || []);
    }
    // a short line in the panel header for captions while the full chat is on screen (the bubble never covers the panel)
    var subT = 0;
    function subCaption(text) {
      clearTimeout(subT);
      panel.classList.toggle('is-saying', !!text);
      if (text) subLine.textContent = text; else subLine.innerHTML = 'Personal shopper<span class="l2-sub-x"> \u00b7 Scout</span>';
      if (!text) fitSub();
      if (text) subT = setTimeout(function () { subCaption(null); }, clamp(2200 + text.length * 45, 3000, 9000));
    }

    /* ================= talking: everything goes through the director ================= */
    var lastAsk = { q: '', t: 0 }, lastTypedIn = '', pendingAsk = 0, heardStash = null, written = {};
    function normQ(t) { return String(t || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
    // a question from the panel, the quick menu, a chip, a page "ask Luca" button or a drop: the user's words go to the
    // shared transcript here; the director answers through ui.reply and speaks
    function askVia(text, via, o) {
      o = o || {};
      text = String(text == null ? '' : text).trim();
      if (!text) return Promise.resolve(null);
      var t = now();
      if (text === lastAsk.q && t - lastAsk.t < 900) return Promise.resolve(null);     // the page and our click handler both fired
      lastAsk = { q: text, t: t };
      if (o.from) lastTypedIn = o.from;
      if (gateOn || !started) { gateQ.push(['ask', [text, { via: via }]]); return Promise.resolve(null); }
      try { if (V()) V().unlock(); } catch (e) { /* not in a gesture */ }
      record('user', text); written[normQ(text)] = now();
      if (isOpen()) typing(true);
      rig.mood('thinking', 4000); lastAct = now();
      var d = D(), my = ++pendingAsk;
      if (!d) return waitDirector().then(function (dd) { return dd ? askVia2(dd, text, via, my) : noDirector(text); });
      return askVia2(d, text, via, my);
    }
    function askVia2(d, text, via, my) {
      var p;
      try { p = Promise.resolve(d.ask(text, { via: via })); } catch (e) { p = Promise.resolve(null); }
      return p.then(function (r) { if (my === pendingAsk) typing(false); return r; }, function () { typing(false); return null; });
    }
    function waitDirector() {
      return new Promise(function (res) { var n = 0; (function w() { if (D()) return res(D()); if (++n > 30) return res(null); setTimeout(w, 100); })(); });
    }
    function noDirector(text) {     // a stand-alone page with neither director nor brain: the tiny stub answers in words only
      typing(false);
      var r = window.LucaBrain ? { say: 'One moment, I\u2019m still getting set up. Try that again in a second.', mood: 'apologetic', chips: [] } : Stub.ask(text);
      renderReply(r, { via: 'type' });
      return Promise.resolve(r);
    }
    var PAGE_ACTS = /^(tour|navigate|go|walkTo|point|show|highlight|click|perform|explain|scroll|type|openBidList|openCart|back|forward)$/;
    function hasCard(html, say) {
      if (!html) return false;
      if (/<(table|ol|ul|button|dl|section|article|figure|img|svg)\b|lb-card|lb-table|lb-btn|data-luca-act/i.test(html)) return true;
      return plain(html).length > String(say || '').length + 60;
    }
    // ui.reply: a brain Reply as a short bubble, a transcript entry, chips and (in the panel) the html card
    function renderReply(r, o) {
      o = o || {};
      if (!r) return;
      noteGloss(r.say, r.gloss);
      typing(false);
      var via = o.via || '';
      if (via === 'greet') { greetReply(r); return; }
      // the visitor's words (C2): the shell already wrote them for what was typed or tapped in its own UI; voice, links
      // and the page's own "Ask Luca" buttons are written here
      var said = o.text || o.q || o.question || (via === 'voice' && heardStash && now() - heardStash.t < 15000 ? heardStash.text : '');
      if (said && via !== 'exec' && via !== 'event') {
        var wk = normQ(said);
        if (written[wk] && now() - written[wk] < 120000) delete written[wk];
        else { lastAsk = { q: said, t: now() }; record('user', said); }
      }
      if (via === 'voice') heardStash = null;
      var intent = String(r.intent || ''), care = /^care:/.test(intent), guard = /^guard:/.test(intent);
      if (o.stale) { var st = r.say || plain(r.html); if (st) record('luca', st, r.html || '', Array.isArray(r.chips) ? r.chips : null, r); return; }   // overtaken by a newer question: transcript only
      var say = r.say || (r.html ? plain(r.html).slice(0, 180) : '');
      var chips = Array.isArray(r.chips) ? r.chips : null;
      if (!say && !r.html) { if (chips) setChips(chips, { exact: care || guard || !chips.length }); return; }
      record('luca', say, r.html || '', chips, r);
      // C4: exact chips; care:/guard: never get suggestions added
      if (chips) setChips(chips, { exact: care || guard || !chips.length });
      else if (care || guard) setChips([], { exact: true });
      else refreshChips();
      // the panel opens for a card, or when the question was typed in it. Never for a reply that sends him off to act on
      // the page (a tour, a trip, a tap, an explanation of a figure): the page is what you need to see then, so the card
      // waits in the chat behind a "Details" button and the bubble carries the words
      var acts = Array.isArray(r.actions) ? r.actions : [];
      var pageAct = acts.some(function (a) { return a && PAGE_ACTS.test(String(a.type || '')); });
      var tourAct = acts.some(function (a) { return a && a.type === 'tour'; }) || /^tour/.test(intent);
      var card = hasCard(r.html, say) && !r.quiet && via !== 'event';
      var typedPanel = via === 'type' && lastTypedIn === 'panel';
      var wantPanel = (card && !pageAct && !tourAct) || (typedPanel && !tourAct);
      if (wantPanel && !gateOn && !tourState && !(agentBusy && phone())) open({ noFocus: true });
      if (typedPanel) lastTypedIn = '';
      // a phone keyboard left up by the question would keep the sheet over what he is about to show
      if ((pageAct || tourAct) && phone() && document.activeElement === input) { try { input.blur(); } catch (e) { /* gone */ } }
      if (tourState && via === 'event') { /* a bid line during a tour: the transcript has it; the tour keeps the bubble */ }
      else if (!panelLive()) showBubble(say, r.quiet || phone() ? null : chips, { mood: r.mood, kind: 'reply', care: care, details: card && !isOpen() });
      else if (phone()) subCaption(null);
      eventText = via === 'event' ? say : '';
      if (care) { rig.gesture(null); rig.mood(r.mood === 'concerned' ? 'concerned' : 'neutral', 12000); }   // calm: no hop, no cheer
      else if (r.mood && via !== 'event') emote(r.mood);
      else if (via === 'event' && !fly.busy() && !dragging) eventGesture(intent, r.mood);
      lastAct = now();
    }
    function eventGesture(intent, mood) {
      if (/accept/.test(intent)) { rig.gesture(R() ? null : 'backflip'); rig.mood('excited', 3200); }
      else if (/revis/.test(intent)) rig.mood('excited', 1800);
      else if (/^bid/.test(intent) && !/list/.test(intent)) rig.gesture('nod');
      else if (mood) rig.mood(mood, 2000);
    }
    // the greeting (the director's greet(), or the brain directly without one): a bubble that folds into the tag
    function greetReply(g) {
      var chips = Array.isArray(g.chips) ? g.chips : null;
      U.greeted = true; saveUI();
      record('luca', g.say, g.html || '', chips, g);
      if (chips) setChips(chips, { exact: !chips.length }); else refreshChips();
      if (panelLive()) { emote(g.mood || 'happy'); return; }
      showBubble(g.say, chips, { mood: g.mood, kind: 'greet' });
      if (!R()) rig.gesture('wave');
      rig.mood(g.mood || 'happy');
    }
    // body.say: the director speaks (clip or mime) and calls ui.caption
    function sayLine(text, mood) {
      text = String(text || '').trim(); if (!text) return Promise.resolve('empty');
      var d = D();
      if (d && d.speak) { try { return Promise.resolve(d.speak(text, { mood: mood })); } catch (e) { /* fall through */ } }
      showCaption(text, { mood: mood });
      var v = V();
      if (v && v.speak) { try { return Promise.resolve(v.speak(text, { persona: 2, mood: mood || 'neutral', mime: true })); } catch (e) { /* mime by hand */ } }
      rig.talk(true);
      return sleep(clamp(text.length * 48, 900, 6500)).then(function () { rig.talk(false); return 'done'; });
    }
    // greeting and hand-off lines: spoken through the director with their bank ids when the brain gives them
    function speakLine(text, mood, ids) {
      var d = D();
      if (d && d.speak) { try { d.speak(text, { mood: mood, ids: ids && ids.length ? ids : undefined, interrupt: true }); return; } catch (e) { /* mime below */ } }
      var v = V();
      if (v && v.speak) { try { v.speak(text, { persona: 2, mood: mood, mime: true }); return; } catch (e) { /* silent */ } }
    }

    /* ---- the mouth: LucaVoice speak:level (real clip amplitude, or the mime envelope) ---- */
    var speaking = false, lvCount = 0, lvMax = 0, shapes = {}, lvSrc = {};
    (function hookVoice(n) {
      var v = V();
      if (!v || !v.on) { if (n < 60) setTimeout(function () { hookVoice(n + 1); }, 150); return; }
      // desktop: the bubble stays while he speaks; phones: the docked caption keeps its own short clock (it never sits on the page for long)
      v.on('speak:start', function (p) { if (p && p.persona && +p.persona !== 2) return;
        if (pendingDoit && tourState && now() - pendingDoit.t < 8000) { setTimeout(function () { try { if (pendingDoit && V()) V().stop(); } catch (e) { /* none */ } }, 0); }
        speaking = true; rig.talk(false); if (bubbleKind && !bubble.hidden && (!phone() || bubbleKind === 'tour')) bubbleUntil = Infinity; });
      v.on('speak:level', function (p) {
        var x = p && +p.v || 0; rig.level(x);
        if (speaking) { lvCount++; lvMax = Math.max(lvMax, x); shapes[rig.lvShape] = 1; var k = (p && p.src) || '?'; lvSrc[k] = (lvSrc[k] || 0) + 1; }
      });
      v.on('speak:end', function () {
        speaking = false; rig.level(0);
        if (!bubble.hidden && bubbleUntil === Infinity && bubbleKind !== 'tour' && bubbleKind !== 'catch') bubbleUntil = now() + (phone() ? 900 : 1800);
      });
      v.on('voice:change', syncToggles);
      v.on('listen:final', function (p) { if (p && p.command) heardStash = { text: String(p.command), t: now() }; });
      syncToggles();
    })(0);

    /* ================= speech bubble ================= */
    var bubbleUntil = 0, bubbleHold = false, bubbleKind = '', bubbleSide = 'top', bubbleScoredAt = 0, bubbleScroll0 = 0, bubbleText = '';
    var quietUntil = 0, minSayUntil = 0, bubbleSig = '', bubblePos = null;
    function readMs(text) { return phone() ? clamp(1600 + text.length * 32, 2600, 5600) : clamp(2600 + text.length * 50, 4200, 11000); }
    // round 3: a Mandarin line (the Vendor desk) carries an English gloss, shown small under the bubble text
    var glossMap = {};
    function noteGloss(text, g) { text = String(text || '').trim(); if (text && g) glossMap[text] = String(g); }
    function glossOf(text) { return glossMap[String(text || '').trim()] || ''; }
    function showBubble(text, chips, opts) {
      opts = opts || {};
      if (gateOn) return;
      text = String(text || '');
      // out of sight: the open panel's header says it; with no panel the words still show (never lost)
      if (figHidden && !tourState && isOpen()) { subCaption(text); return; }
      if (panelLive() && phone() && !opts.tour) { subCaption(text); return; }      // the sheet is up: never over it
      if (U.min && opts.kind !== 'tour' && opts.kind !== 'catch' && !opts.force) return;
      if (listenFull && opts.kind !== 'tour') return;           // the live transcript has the floor while he listens
      var sig = opts.tour ? [opts.tour.id, opts.tour.i, opts.tour.total, opts.tour.mode, !!opts.tour.waitingForUser, opts.label].join('|') : '';
      var same = !bubble.hidden && bubbleText === text && bubbleKind === (opts.kind || 'say') && sig === bubbleSig;
      bubbleKind = opts.kind || 'say'; bubbleText = text; bubbleSig = sig;
      var ph = phone();
      bubble.classList.toggle('is-dock', ph);
      if (!same) {
        bK.textContent = opts.label || 'Luca';
        bT.textContent = text;
        var gl = opts.tour ? '' : glossOf(text); bG.textContent = gl; bG.hidden = !gl;
        var acts = '';
        if (opts.tour) {
          var s = opts.tour, guide = s.mode === 'guide';
          var armed = pendingDoit && pendingDoit.id === s.id && pendingDoit.i === s.i;
          acts = (guide ? '<button type="button" class="l2-bb l2-bb--go' + (armed ? ' is-armed' : '') + '" data-l2-tour="doit"' + (armed ? ' aria-pressed="true"' : '') + '>' + ICON.hand + 'Do it for me</button>' : '') +
            '<button type="button" class="l2-bb' + (guide ? '' : ' l2-bb--go') + '" data-l2-tour="next">' + (s.i >= s.total - 1 ? 'Finish' : 'Next') + '</button>' +
            '<button type="button" class="l2-bb l2-bb--ghost" data-l2-tour="stop">Stop</button>';
        } else if (!ph) {
          (chips || []).slice(0, 3).forEach(function (c) { acts += '<button type="button" class="l2-bb" data-l2-chip="' + esc(c) + '">' + esc(c) + '</button>'; });
          if (opts.details) acts += '<button type="button" class="l2-bb l2-bb--go" data-l2="chat">Details</button>';
          else if (opts.kind === 'greet' || (chips && chips.length && !panelLive())) acts += '<button type="button" class="l2-bb l2-bb--go" data-l2="chat">Chat</button>';
        } else if (opts.details) acts = '<button type="button" class="l2-bb l2-bb--more" data-l2="chat">Details</button>';
        bActs.innerHTML = acts;
      }
      bubble.classList.toggle('is-tour', !!opts.tour);
      bubble.classList.toggle('is-greet', bubbleKind === 'greet');
      if (opts.tour) { bProg.style.transform = 'scaleX(' + ((opts.tour.i + 1) / Math.max(1, opts.tour.total)).toFixed(3) + ')'; }
      hideTag(); hideHear();
      if (bubble.hidden || !bubble.classList.contains('is-in')) { bubble.hidden = false; void bubble.offsetWidth; bubble.classList.add('is-in'); bubblePos = null; }
      var ms = opts.ms || (bubbleKind === 'greet' ? (ph ? 3400 : 9000) : readMs(text));
      bubbleUntil = opts.sticky || tourState && opts.tour ? Infinity : (speaking && !ph ? Infinity : now() + ms);
      bubbleScroll0 = scrollY;
      placeBubble(true);
    }
    var eventText = '';   // the narration line last put up (ui.clear('event') drops it)
    function hideBubble() {
      if (bubble.hidden) return;
      bubble.classList.remove('is-in'); bubbleUntil = 0; bubblePos = null;
      var k = bubbleKind; bubbleKind = ''; bubbleText = ''; bubbleSig = '';
      setTimeout(function () { if (!bubble.classList.contains('is-in')) bubble.hidden = true; }, 220);
      if (k === 'greet') tagSoon();
    }
    // ui.caption: what he is saying right now (director lines, tour narration, "This one's yours to tap", tips)
    var menuPrompt = '';
    function showCaption(text, o) {
      o = o || {};
      text = String(text || '').trim(); if (!text) return;
      // what he says as he acts ("On it!", "This one's yours to tap.", an explanation) belongs in the conversation too
      if (!tourState && (o.of === 'ack' || o.of === 'result' || o.of == null) && text !== lastLucaText && text !== menuPrompt) record('luca', text);
      if (menuOpen && text === menuPrompt) return;                     // the open menu already shows it
      if (!tourState && o.of === 'tour') return;                       // a tour line finishing after Stop: the tour is gone
      if (tourState && (o.of === 'tour' || o.of == null || o.of === 'result')) { tourState.say = text; showBubble(text, null, { kind: 'tour', label: tourLabel(tourState), tour: tourState }); return; }
      if (tourState && bubbleKind === 'tour' && !bubble.hidden) return; // other lines during a tour: the transcript has them
      // the same words ui.reply just put up: keep that bubble (and its chips), only give it the speaking time
      if (!bubble.hidden && bubbleText === text) {
        // the line is being spoken: keep it up while it plays (on a phone only briefly: the docked bubble must not sit on content)
        if (o.ms && bubbleUntil !== Infinity) bubbleUntil = Math.max(bubbleUntil, now() + (phone() && bubbleKind !== 'tour' ? Math.min(o.ms + 1200, 3600) : o.ms + 1200));
        return;
      }
      if (panelLive() && (phone() || text === lastLucaText)) { subCaption(text); return; }   // the open chat already shows it
      // phone: the lowered sheet (peek) still shows the newest lines, so the words go there, not in a second bubble
      if (phone() && isOpen() && !docked && !panel.classList.contains('is-bidpeek') && text === lastLucaText) { subCaption(text); return; }
      if (now() < quietUntil && o.of !== 'result') return;
      showBubble(text, null, { kind: 'say', mood: o.mood, ms: o.ms ? clamp(o.ms + 1200, 2400, 12000) : 0, force: U.min && now() < minSayUntil });
    }
    // L2-04: the bubble goes where it covers the least: never on a no-go zone, the panel, himself or what he is showing.
    // Phones: a small caption docked beside him. Re-scored a few times a second, with hysteresis.
    var bObs = [], bObsAt = 0;
    function bubbleObstacles() {
      if (now() - bObsAt < 400) return bObs;
      bObsAt = now();
      var vw = innerWidth, vh = innerHeight, out = [];
      var list = document.querySelectorAll('a[href],button,input,select,textarea,[role="button"],[role="tab"],h1,h2,h3,label,svg,canvas,img,[data-luca-figure]');
      for (var i = 0; i < list.length; i++) {
        var o = list[i]; if (root.contains(o)) continue;
        var r = o.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
        if (r.right < 0 || r.left > vw || r.bottom < 0 || r.top > vh) continue;
        if (!seen_(o)) continue;          // a closed menu's links (visibility: hidden, opacity 0) are not on screen
        if (r.width * r.height > vw * vh * 0.3) continue;
        if (/^(svg|IMG)$/i.test(o.tagName) && o.closest('a,button') && o.closest('a,button') !== o) continue;   // an icon inside a control: the control counts
        // controls weigh most (never hide what you might tap), then figures, then headings
        var w = /^(A|BUTTON|INPUT|SELECT|TEXTAREA|LABEL)$/.test(o.tagName) || /^(button|tab)$/.test(o.getAttribute('role') || '') ? 7 : /^H[1-3]$/.test(o.tagName) ? 1.6 : 3;
        out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: w, el: o });
      }
      // the page's own tooltips (the heat map's country card): never under his words
      tipRects().forEach(function (r) { out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: 9 }); });
      // what only the visitor may do (the attestation boxes, Accept / Decline): when he says "this one's yours to tap",
      // his words never sit on it
      var nc = document.querySelectorAll('[data-luca-noclick]');
      for (var ni = 0; ni < nc.length && ni < 40; ni++) {
        if (root.contains(nc[ni]) || !seen_(nc[ni])) continue;
        var nr = nc[ni].getBoundingClientRect(); if (nr.width < 2 || nr.bottom < 0 || nr.top > vh || nr.right < 0 || nr.left > vw) continue;
        if (nr.width * nr.height > vw * vh * 0.5) continue;
        out.push({ left: nr.left, top: nr.top, right: nr.right, bottom: nr.bottom, w: 10 });
      }
      // a scrolling ticker (a marquee of recent bids) counts as one steady band: its items slide under any spot in
      // turn, and scoring them one by one would chase the bubble back and forth across the page
      var bands = [];
      function inBand(e, w) {
        var bd = movingBand(e); if (!bd) return false;
        if (bands.indexOf(bd) < 0) { bands.push(bd); var br = bd.getBoundingClientRect(); if (br.bottom > 0 && br.top < vh) out.push({ left: br.left, top: br.top, right: br.right, bottom: br.bottom, w: w, el: bd }); }
        return true;
      }
      // words on the page (a card's lines, a paragraph): cheap to cover, but empty space is better
      textEls().forEach(function (e) {
        var r = e.getBoundingClientRect(); if (r.width < 2 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) return;
        if (inBand(e, 1.6)) return;
        out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: 0.7, el: e });
      });
      // figures and data values (prices, scores, counts, stats): the numbers you came to read
      dataEls().forEach(function (e) {
        var r = e.getBoundingClientRect(); if (r.width < 2 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) return;
        if (inBand(e, 1.6)) return;
        out.push({ left: r.left - 3, top: r.top - 3, right: r.right + 3, bottom: r.bottom + 3, w: 8, el: e });
      });
      // the header (pinned or not, while it is on screen): its nav, search, Bid List and cart stay reachable
      var hb = headerBottom(); if (hb > 0) out.push({ left: 0, top: 0, right: vw, bottom: hb, w: 6 });
      else {
        var hd = document.querySelector('header, [role="banner"]');
        if (hd && !root.contains(hd)) { var hr = hd.getBoundingClientRect(); if (hr.bottom > 0 && hr.top < vh * 0.3 && hr.height < vh * 0.3) out.push({ left: 0, top: Math.min(0, hr.top), right: vw, bottom: hr.bottom, w: 6 }); }
      }
      bObs = out; return out;
    }
    function seen_(e) {
      if (e.checkVisibility) { try { return e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); } catch (x) { /* older */ } }
      var cs = getComputedStyle(e); return cs.visibility !== 'hidden' && +cs.opacity > 0.05;
    }
    // text with a number in it (a price, a score, a count, a stat) that sits on screen: data he should never cover
    var dataCache = { t: -1e9, list: [], text: [] };
    var dataStamp = 0;
    function dataEls() {
      var tn = now();
      // within a quarter second the same list serves (one placement asks many times); up to 1.5 s it serves unless a
      // live feed (B's bids in flight) swapped its rows out of the page
      if (tn - dataCache.t < 250) return dataCache.list;
      if (tn - dataCache.t < 1500) {
        var L = dataCache.list, T = dataCache.text || [], gone = false;
        for (var gi = 0; gi < L.length && !gone; gi++) if (!L[gi].isConnected) gone = true;
        for (var gj = 0; gj < T.length && !gone; gj++) if (!T[gj].isConnected) gone = true;
        if (!gone) return L;
      }
      dataCache.t = tn;
      var out = [], txt = [], scope = document.querySelector('main') || document.body, vh = innerHeight, big = innerWidth * vh * 0.25, stamp = ++dataStamp;
      dataCache.text = txt;
      if (!document.createTreeWalker) return (dataCache.list = out);
      var w = document.createTreeWalker(scope, 4, null), n, k = 0;
      while ((n = w.nextNode()) && k < 6000) {
        k++;
        var s = n.nodeValue; if (!s || s.length > 600 || !/\S/.test(s)) continue;
        var p = n.parentElement; if (!p || p.__l2seen === stamp || root.contains(p)) continue;
        try { p.__l2seen = stamp; } catch (x) { /* frozen */ }
        if (p.closest('script,style,noscript,[hidden],svg')) continue;     // aria-hidden decoration still shows its numbers
        var pr_ = p.getBoundingClientRect(); if (pr_.bottom < -200 || pr_.top > vh + 200 || pr_.width < 2 || !seen_(p)) continue;
        // a number (a price, a score, a count, a stat) is data; any other words are text he would rather not cover
        if (s.length <= 80 && /\d/.test(s)) { if (out.length < 600) out.push(p); }
        else if (pr_.width * pr_.height < big && txt.length < 600) txt.push(p);
      }
      dataCache.list = out; return out;
    }
    function textEls() { dataEls(); return dataCache.text || []; }
    // the clip box of an endlessly sliding track (a ticker), or null; worked out once per element
    function movingBand(e) {
      if (e.__l2band !== undefined) return e.__l2band;
      var band = null;
      for (var a = e.parentElement, i = 0; a && a !== document.body && i < 6 && !band; a = a.parentElement, i++) {
        if (!a.getAnimations) break;
        var an = a.getAnimations();
        for (var j = 0; j < an.length; j++) {
          var tm = an[j].effect && an[j].effect.getTiming ? an[j].effect.getTiming() : null;
          if (!tm || tm.iterations !== Infinity || !a.parentElement) continue;
          var ar = a.getBoundingClientRect(), pr = a.parentElement.getBoundingClientRect();
          if (ar.width > pr.width * 1.3) { band = a.parentElement; break; }
        }
      }
      try { e.__l2band = band; } catch (x) { /* frozen */ }
      return band;
    }
    // visible page tooltips (pointer-events: none, so elementsFromPoint never reports them)
    var tipCache = { t: -1e9, list: [] };
    function tipRects() {
      if (now() - tipCache.t < 150) return tipCache.list;
      tipCache.t = now();
      var out = tipCache.list = [], l = document.querySelectorAll('[role="tooltip"],.maptip,[class*="__tip"],[class*="tooltip"]');
      for (var i = 0; i < l.length; i++) {
        var e = l[i]; if (root.contains(e)) continue;
        var r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > innerHeight) continue;
        var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.3) continue;
        out.push(r);
      }
      return out;
    }
    var bScores = {};
    var bubbleNudge = null;      // {k, dy}: the few px a scan spot was nudged by at its last scoring
    function placeBubble(force) {
      if (bubble.hidden) return;
      var b = fly.box(), bw = bubble.offsetWidth, bh = bubble.offsetHeight, vw = innerWidth, vh = innerHeight, m = phone() ? 8 : 10;
      var headTop = b.top + b.height * 0.03, cx = b.left + b.width / 2, ph = phone();
      var C = ph ? {
        left: [b.left + b.width * 0.18 - bw - 2, b.top + b.height * 0.1], right: [b.left + b.width * 0.82 + 2, b.top + b.height * 0.1],
        top: [cx - bw * 0.8, headTop - bh - 4], topR: [cx - bw * 0.2, headTop - bh - 4],
        below: [cx - bw * 0.5, b.top + b.height + 4]      // he is up by the header in mid-screen: under him, never over him
      } : {
        top: [cx - bw * 0.76, headTop - bh - 6], topR: [cx - bw * 0.24, headTop - bh - 6],
        left: [b.left + b.width * 0.2 - bw - 2, b.top + b.height * 0.06], right: [b.left + b.width * 0.8 + 2, b.top + b.height * 0.06],
        leftUp: [b.left + b.width * 0.2 - bw - 2, b.top + b.height * 0.45 - bh], rightUp: [b.left + b.width * 0.8 + 2, b.top + b.height * 0.45 - bh],
        below: [cx - bw * 0.5, b.top + b.height + 4]
      };
      // a pinned header stays readable: while he is below it, the bubble keeps under it too
      var hb = headerBottom(), topM = hb > 0 && b.top > hb + 4 && hb < vh * 0.3 ? hb + 6 : m;
      function fit(p) { return [clamp(p[0], m, vw - bw - m), clamp(p[1], topM, Math.max(topM, vh - bh - m))]; }
      // free space anywhere near him (a column under his head and both edges): used when every spot by him covers
      // something (a popover he points into, a header he taps, a dense board). No tail: the words float on their own
      var sx = [clamp(cx - bw / 2, m, vw - bw - m), m, vw - bw - m, clamp(b.left + b.width + 6, m, vw - bw - m), clamp(b.left - bw - 6, m, vw - bw - m)].filter(function (x, i, a) { for (var j = 0; j < i; j++) if (Math.abs(a[j] - x) < 24) return false; return true; });
      for (var si = 0; si < sx.length; si++) for (var sy = topM, n_ = 0; sy <= vh - bh - m && n_ < 40; sy += 28, n_++) C['s' + si + '_' + n_] = [sx[si], sy];
      // the tour card holds still while he travels, so its Next / Stop / Do it for me stay where your finger is
      var frozen = bubbleKind === 'tour' && fly.busy() && !!bubblePos;
      var dockTour = ph && bubbleKind === 'tour';
      var t = now(), pr = panelBox();
      // a ring round a whole map or board: a strip along its edge is fine for a spoken line (its hotspots, buttons and
      // numbers still count on their own); a tour card never sits on what the step shows
      var ringW = function (rr) { return bubbleKind !== 'tour' && rr.width * rr.height > vw * vh * 0.15 ? 2.5 : 60; };
      if (!frozen && (force || t - bubbleScoredAt > 320)) {
        bubbleScoredAt = t;
        var body = bodyNow(), obs = bubbleObstacles(), tgt = awayEl && awayEl.isConnected ? awayEl.getBoundingClientRect() : null, rings = [];
        var tgtW = tgt ? ringW(tgt) * 40 / 60 : 0;      // the same for what he is going for: a whole map's edge strip is fine
        var rl = document.querySelectorAll('.luca-ring,.l2-ring');
        for (var ri = 0; ri < rl.length; ri++) { var rr = rl[ri].getBoundingClientRect(); if (rr.width > 2 && getComputedStyle(rl[ri]).opacity > 0.05) rings.push(rr); }
        if (window.__l2bdbg) bScores.all = [];
        var bias = ph ? { left: 0, right: 500, top: 900, topR: 1100, below: 1600 } : { top: 0, topR: 900, right: 1800, left: 1800, rightUp: 2200, leftUp: 2200, below: 2600 }, best = null;
        var hx = cx, hy = headTop + b.height * 0.2;
        Object.keys(C).forEach(function (k) {
          var p = fit(C[k]), r = { left: p[0], top: p[1], right: p[0] + bw, bottom: p[1] + bh };
          var hard = (pr && ov(r, pr) > 0) || zoneHit(r, 4) > 0 || (menuOpen && ov(r, menu.getBoundingClientRect()) > 0);
          var scanK = k.charAt(0) === 's' && k.indexOf('_') > 0;
          // on a phone the tour card is a docked bar (top or bottom edge, whichever hides less): its Next / Stop never
          // ride along with him and never land on what he shows you
          if (dockTour && !scanK) return;
          var sc = (scanK ? (dockTour ? 1900 + Math.min(p[1] - topM, Math.max(0, vh - bh - m - p[1])) * 120 : (ph ? 1900 : 3000) + Math.hypot(p[0] + bw / 2 - hx, p[1] + bh / 2 - hy) * (ph ? 5 : 4)) : bias[k] + (Math.abs(p[0] - C[k][0]) + Math.abs(p[1] - C[k][1])) * 30) + (hard ? 1e7 : 0);
          // never over Luca himself (you could not tap him, and he looks cut in half), nor what he is going for
          var ovB = ov(r, body);
          sc += ovB * 90 + (ovB > area(body) * 0.04 ? 2e6 : 0) + (tgt ? ov(r, tgt) * tgtW : 0);
          for (var j = 0; j < rings.length; j++) sc += ov(r, rings[j]) * ringW(rings[j]);     // never cover what he is showing you
          for (var i = 0; i < obs.length; i++) sc += ov(r, obs[i]) * obs[i].w;
          if (k === bubbleSide) sc *= 0.82;
          if (!scanK) bScores[k] = Math.round(sc);
          if (window.__l2bdbg) (bScores.all = bScores.all || []).push(k + '@' + Math.round(p[0]) + ',' + Math.round(p[1]) + '=' + Math.round(sc));
          if (!best || sc < best.sc) best = { k: k, sc: sc };
        });
        // a free-floating spot from the scan sits on a 28 px grid: nudge it a few px up or down when that clears a
        // heading's top or a row's edge (the words never half-hide a panel title)
        if (/^s\d+_/.test(best.k) && !dockTour) {
          var p0 = fit(C[best.k]), sc0 = null;
          var costAt = function (y) {
            var r = { left: p0[0], top: y, right: p0[0] + bw, bottom: y + bh };
            if ((pr && ov(r, pr) > 0) || zoneHit(r, 4) > 0 || (menuOpen && ov(r, menu.getBoundingClientRect()) > 0) || y < topM || y > vh - bh - m) return Infinity;
            var c = ov(r, body) * 90 + (ov(r, body) > area(body) * 0.04 ? 2e6 : 0) + (tgt ? ov(r, tgt) * tgtW : 0);
            for (var j2 = 0; j2 < rings.length; j2++) c += ov(r, rings[j2]) * ringW(rings[j2]);
            for (var i2 = 0; i2 < obs.length; i2++) c += ov(r, obs[i2]) * obs[i2].w;
            return c;
          };
          sc0 = costAt(p0[1]); var bestDy = 0;
          [-6, -12, -18, -24, 6, 12, 18, 24].forEach(function (dy) { var c = costAt(p0[1] + dy); if (c < sc0 - 40) { sc0 = c; bestDy = dy; } });
          if (bestDy) best.nudge = bestDy;
        }
        bubbleNudge = best.nudge ? { k: best.k, dy: best.nudge } : null;
        bScores.best = best.k + ':' + Math.round(best.sc) + (best.nudge ? '~' + best.nudge : '');
        bubbleSide = best.k;
        // nowhere to put it without covering the open panel or a no-go zone: say it in the panel header instead
        if (best.sc >= 1e7 * 0.82) {
          if (bubbleKind !== 'tour') { var txt = bubbleText; hideBubble(); if (isOpen() && !docked) subCaption(txt); return; }
        }
      }
      if (bubbleNudge && bubbleNudge.k === bubbleSide && C[bubbleSide]) C[bubbleSide] = [C[bubbleSide][0], fit(C[bubbleSide])[1] + bubbleNudge.dy];
      var q = frozen ? bubblePos : fit(C[bubbleSide] || C.left || C.top);
      if (bubbleKind === 'tour' && bubblePos && !frozen && Math.abs(q[0] - bubblePos[0]) + Math.abs(q[1] - bubblePos[1]) > 3) {
        // he has landed: the tour card glides to its new place instead of jumping
        q = [bubblePos[0] + (q[0] - bubblePos[0]) * 0.22, bubblePos[1] + (q[1] - bubblePos[1]) * 0.22];
      }
      bubblePos = q;
      bubble.style.transform = 'translate3d(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px,0)';
      if (frozen || !C[bubbleSide] || /^s\d+_/.test(bubbleSide)) { bubble.setAttribute('data-side', 'none'); return; }
      var side = bubbleSide === 'topR' ? 'top' : bubbleSide.replace(/Up$/, '');
      if (side === 'top' || side === 'below') bubble.style.setProperty('--tail', clamp(cx - q[0], 18, bw - 18).toFixed(1) + 'px');
      else bubble.style.setProperty('--tailY', clamp(b.top + b.height * 0.2 - q[1], 14, bh - 14).toFixed(1) + 'px');
      if (side === 'top' && q[1] + bh > headTop + 4) side = 'none';
      if (side === 'below' && q[1] < b.top + b.height - 4) side = 'none';
      if (side === 'left' && q[0] + bw > b.left + b.width * 0.3) side = 'none';
      if (side === 'right' && q[0] < b.left + b.width * 0.7) side = 'none';
      bubble.setAttribute('data-side', side);
    }
    bubble.addEventListener('pointerenter', function () { bubbleHold = true; });
    bubble.addEventListener('pointerleave', function () { bubbleHold = false; if (bubbleUntil !== Infinity) bubbleUntil = Math.max(bubbleUntil, now() + 2500); });
    bubble.addEventListener('focusin', function () { bubbleHold = true; });
    bubble.addEventListener('focusout', function () { bubbleHold = false; });

    /* ---- the "Ask Luca" tag: what's left of the greeting once it folds away, until he has been tapped ---- */
    var tagAt = 0, tagMemo = { t: 0 };
    function tagSoon() { tagAt = now() + 300; }
    function hideTag() { tag.hidden = true; tag.classList.remove('is-in'); }
    function tagWanted() { return tagAt && now() >= tagAt && !U.opened && !U.tapped && !isOpen() && !menuOpen && bubble.hidden && where === 'home' && !fly.busy() && !tourState && !dragging && !gateOn && !figHidden && !U.min && !listenFull; }
    function placeTag() {
      var want = tagWanted();
      if (!want) { if (!tag.hidden) hideTag(); return; }
      if (tag.hidden) { tag.hidden = false; void tag.offsetWidth; tag.classList.add('is-in'); }
      var b = fly.box(), tw = tag.offsetWidth, th = tag.offsetHeight;
      var x = b.left + b.width * 0.24 - tw, y = b.top + b.height * 0.36;
      var r = { left: x, top: y, right: x + tw, bottom: y + th };
      // the tag never sits on the page's words or controls either (a vendor's name, a stat): other side, else none
      var tagBad = function (r) {
        var key = Math.round(r.left) + ',' + Math.round(r.top), t = now();
        if (tagMemo[key] != null && t - tagMemo.t < 700) return tagMemo[key];
        if (t - tagMemo.t >= 700) tagMemo = { t: t };
        var cv = cover(r, { rows: 2 });
        return (tagMemo[key] = zoneHit(r, 4) > 0 || !clean(cv) || cv.text > 1 || cv.ctl > 0 || inkOver(r) > (r.right - r.left) * (r.bottom - r.top) * 0.05);
      };
      if (x < 8 || tagBad(r)) { x = b.left + b.width * 0.76; r = { left: x, top: y, right: x + tw, bottom: y + th }; if (x + tw > innerWidth - 6 || tagBad(r)) { hideTag(); return; } }
      tag.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    }

    /* ================= the quick menu (feature 4) ================= */
    var menuFocusBack = null, menuAt = 0, menuPinned = false;
    // the visitor is using the menu right now (typing, focused in it, or just opened it): a page change under it (a
    // tour step, a plan still finishing) must not snatch it away; it refreshes for the new page instead
    function menuEngaged() {
      if (!menuOpen) return false;
      var a = document.activeElement;
      return (a && menu.contains(a) && a !== menu) || !!(mIn.value && mIn.value.trim()) || now() - menuAt < 6000;
    }
    function menuData() {
      var d = D(), m = null;
      try { m = d && d.menu ? d.menu() : null; } catch (e) { m = null; }
      if (m) return m;
      // no director yet: the same shape, from the tours and the brain directly
      var T = TR(), V_ = V(), A = AG(), route = ctx().page.route, chips = [];
      try { (brain().suggest ? brain().suggest(ctx()) : []).slice(0, 4).forEach(function (c) { chips.push({ label: c, ask: c }); }); } catch (e) { /* none */ }
      var tours = []; try { tours = T ? T.list(ctx()).slice(0, 3) : []; } catch (e) { tours = []; }
      var tip = null; try { tip = T && T.tip ? T.tip(route) : null; } catch (e) { tip = null; }
      return { tip: tip, chips: chips, tours: tours, voice: !!(V_ && V_.enabled), follow: !!(A && A.follow), mic: !!(V_ && V_.supported && V_.supported.stt), listening: !!(V_ && V_.listening && V_.listening !== 'off') };
    }
    function renderMenu() {
      var m = menuData() || {};
      menuPrompt = m.prompt && m.prompt.text || '';
      mTitle.textContent = menuPrompt || 'Luca';                 // what he says as the menu opens, in his own words
      mTip.textContent = m.tip || 'Tell me where to go, or what to do.';
      if (m.placeholder) mIn.placeholder = m.placeholder;
      if (m.micHint) { mTalk.title = m.micHint; fmic.title = m.micHint; }
      var chips = (m.chips || []).slice(0, 5);
      mChips.innerHTML = chips.map(function (c) {
        var label = typeof c === 'string' ? c : c.label, ask_ = typeof c === 'string' ? c : (c.ask || c.label);
        return '<button type="button" class="l2-chip" data-l2-mask="' + esc(ask_) + '">' + esc(label) + '</button>';
      }).join('');
      mChips.hidden = !chips.length;
      var tours = (m.tours || []).slice(0, phone() ? 2 : 3);
      mTourList.innerHTML = tours.map(function (t) {
        return '<li><span class="l2-m-tt" title="' + esc(t.title || t.id) + '">' + esc(t.title || t.id) + '</span>' +
          '<button type="button" class="l2-mt l2-mt--go" data-l2-tourgo="' + esc(t.id) + '" data-mode="show" aria-label="Show me: ' + esc(t.title || t.id) + '">' + ICON.play + 'Show me</button>' +
          '<button type="button" class="l2-mt" data-l2-tourgo="' + esc(t.id) + '" data-mode="guide" aria-label="Guide me: ' + esc(t.title || t.id) + '">Guide me</button></li>';
      }).join('');
      mTours.hidden = !tours.length;
      var mic = m.mic != null ? !!m.mic : !!(V() && V().supported && V().supported.stt);
      menu.classList.toggle('no-mic', !mic);
      mTalk.hidden = !mic;
      menu.querySelector('[data-l2="hands"]').hidden = !mic;
      syncToggles(m);
    }
    function syncToggles(m) {
      var v = V(), a = AG(), d = D(), st = null;
      try { st = d && d.state ? d.state : null; } catch (e) { st = null; }
      m = m && typeof m === 'object' && 'voice' in m ? m : {};
      var voiceOn = m.voice != null ? !!m.voice : st && st.voice != null ? !!st.voice : !!(v && v.enabled);
      var follow = m.follow != null ? !!m.follow : st && st.follow != null ? !!st.follow : !!(a && a.follow);
      var hands = !!(v && v.listening === 'handsfree') || !!(st && st.listening === 'handsfree');
      var sw = function (k, on) { var b = menu.querySelector('[data-l2="' + k + '"]'); if (b) b.setAttribute('aria-checked', String(!!on)); };
      sw('voice', voiceOn); sw('follow', follow); sw('hands', hands);
      voiceBtn.setAttribute('aria-pressed', String(voiceOn));
      voiceBtn.innerHTML = voiceOn ? ICON.voiceOn : ICON.voiceOff;
      voiceBtn.setAttribute('aria-label', voiceOn ? 'Voice on' : 'Voice off');
      voiceBtn.title = voiceOn ? 'Voice on · Luca speaks his answers' : 'Voice off · captions only';
      var stt = !!(v && v.supported && v.supported.stt);
      fmic.hidden = !stt;
    }
    function openMenu(o) {
      o = o || {};
      if (gateOn || !started) return;
      if (dragging) return;
      U.tapped = true; saveUI();
      renderMenu(); menuAt = now(); menuPinned = false;
      menuOpen = true; menu.hidden = false; void menu.offsetWidth; menu.classList.add('is-in');
      hit.setAttribute('aria-expanded', 'true');
      hideBubble(); hideTag(); hideHear();
      if (figHidden) setHidden(false);
      menuFocusBack = document.activeElement && !root.contains(document.activeElement) ? document.activeElement : null;
      attentive();
      placeMenu(true);
      if (!fly.busy() && !dragging) { rig.gesture(R() ? null : 'hop'); rig.mood('happy', 2200); }
      if (U.min) { U.min = false; saveUI(); needHome = true; }
      // he greets the tap out loud ("What are we hunting for?"), a bank clip when there is one; the menu shows the words
      if (o.byTap && menuPrompt && D() && D().speak) { var m_ = menuData(); try { D().speak(menuPrompt, { ids: m_.prompt && m_.prompt.id ? [m_.prompt.id] : undefined, mood: 'happy' }); } catch (e) { /* silent */ } }
      if (!o.noFocus) setTimeout(function () { try { (mqFine.matches ? mIn : menu.querySelector('.l2-m-talk:not([hidden])') || mIn).focus({ preventScroll: true }); } catch (e) { /* gone */ } }, R() ? 0 : 120);
      trace('menu', { open: true });
    }
    function closeMenu(o) {
      o = o || {};
      if (!menuOpen) return;
      menuOpen = false; menuPinned = false; menu.classList.remove('is-in'); hit.setAttribute('aria-expanded', 'false');
      setTimeout(function () { if (!menuOpen) menu.hidden = true; }, R() ? 0 : 200);
      attentive();
      if (!o.keep && menu.contains(document.activeElement)) { try { (menuFocusBack && menuFocusBack.isConnected ? menuFocusBack : hit).focus({ preventScroll: true }); } catch (e) { /* gone */ } }
    }
    function toggleMenu() { if (menuOpen) closeMenu(); else openMenu(); }
    // above him, else beside him; never on a no-go zone; on phones a card across the screen above him
    function placeMenu(force) {
      if (!menuOpen) return;
      var b = fly.box(), mw = menu.offsetWidth, mh = menu.offsetHeight, vw = innerWidth, vh = innerHeight, m = phone() ? 8 : 12, pr = panelBox();
      var head = b.top + b.height * 0.04, cx = b.left + b.width / 2;
      var C = phone() ? [[m, head - mh - 8], [m, b.top + b.height + 8], [m, vh - mh - m]] :
        [[cx - mw + b.width * 0.3, head - mh - 8], [cx - mw * 0.5, head - mh - 8], [b.left - mw - 6, b.top + b.height - mh], [b.left + b.width + 6, b.top + b.height - mh], [cx - mw * 0.5, b.top + b.height + 8]];
      var best = null;
      C.forEach(function (p, i) {
        var x = clamp(p[0], m, vw - mw - m), y = clamp(p[1], m, vh - mh - m), r = { left: x, top: y, right: x + mw, bottom: y + mh };
        var sc = i * 400 + (Math.abs(x - p[0]) + Math.abs(y - p[1])) * 6 + zoneHit(r, 4) * 40 + ov(r, bodyNow()) * 30 + (pr ? ov(r, pr) * 4 : 0);
        if (!best || sc < best.sc) best = { x: x, y: y, sc: sc };
      });
      menu.style.transform = 'translate3d(' + best.x.toFixed(1) + 'px,' + best.y.toFixed(1) + 'px,0)';
      menu.style.setProperty('--tail', clamp(cx - best.x, 24, mw - 24).toFixed(1) + 'px');
      menu.setAttribute('data-side', best.y + mh <= head ? 'top' : 'none');
    }
    function attentive() { try { if (V()) V().attentive = menuOpen || panelLive(); } catch (e) { /* read-only */ } }
    function startTour(id, mode) {
      closeMenu({ keep: true });
      var d = D();
      if (d && d.run) { try { d.run([{ type: 'tour', id: id, mode: mode }]); return; } catch (e) { /* tours direct */ } }
      if (TR()) TR().start(id, { mode: mode });
    }
    function talk() {
      try { if (V()) V().unlock(); } catch (e) { /* no gesture */ }
      var d = D(), v = V();
      if (listenState !== 'off' && v && v.listening === 'once') { if (d && d.listen) d.listen('off'); else if (v) try { v.listen({ mode: 'once' }).stop(); } catch (e) { /* none */ } return; }
      if (d && d.listen) d.listen('once');
      else if (v && v.listen) v.listen({ mode: 'once' });
    }

    /* ================= listening: glow, ear, live transcript (ui.listening) ================= */
    var heardText = '', hearOffT = 0, errT = 0, listenFull = false;
    function setListening(p) {
      p = p || {};
      var st = p.state || (p.interim != null ? (listenState === 'off' ? 'hearing' : listenState) : 'idle');
      var mode = p.mode || (V() && V().listening) || 'once';
      var on = st === 'listening' || st === 'hearing';
      if (st === 'error') {
        clearTimeout(errT);
        var msg = /not-allowed|denied|service/i.test(String(p.error || '')) ? 'Microphone is blocked. You can type instead.' : 'I didn\u2019t catch that. Try again?';
        showHear(msg, true); errT = setTimeout(hideHear, 2800);
        listenState = 'off';
      } else listenState = on ? (st === 'hearing' ? 'hearing' : 'listening') : 'off';
      // hands-free idling is subtle (his ear glows); push-to-talk or real speech gets the full cue
      var full = listenState === 'hearing' || (listenState === 'listening' && mode !== 'handsfree');
      listenFull = full && listenState !== 'off';
      rig.listen(listenState === 'off' ? 'off' : full ? listenState : 'listening');
      rig.hold(full && !fly.busy() && !dragging ? 'listen' : (rig.holdName === 'listen' ? null : rig.holdName));
      fig.classList.toggle('is-listening', listenState !== 'off' && full);
      fig.classList.toggle('is-hearing', listenState === 'hearing');
      mTalk.setAttribute('aria-pressed', String(listenState !== 'off' && mode === 'once'));
      mTalk.classList.toggle('is-on', listenState !== 'off' && mode === 'once');
      fmic.classList.toggle('is-on', listenState !== 'off' && mode === 'once');
      if (p.interim != null) heardText = String(p.interim || '');
      if (listenState === 'off' && st !== 'error') { clearTimeout(hearOffT); hearOffT = setTimeout(function () { heardText = ''; hideHear(); mLive.hidden = true; }, heardText ? 900 : 0); }
      else if (full) {
        clearTimeout(hearOffT);
        var t = heardText || (listenState === 'hearing' ? 'Go on\u2026' : 'Listening\u2026');
        if (menuOpen) { mLive.hidden = false; mHeard.textContent = t; mLive.classList.toggle('has-text', !!heardText); }
        else showHear(t, false);
        hideBubble();
      }
      syncToggles();
    }
    function showHear(text, isErr) {
      hearT.textContent = text; hear.classList.toggle('is-err', !!isErr); hear.classList.toggle('has-text', !!heardText && !isErr);
      if (hear.hidden) { hear.hidden = false; void hear.offsetWidth; hear.classList.add('is-in'); }
      placeHear();
    }
    function hideHear() { if (hear.hidden) return; hear.classList.remove('is-in'); setTimeout(function () { if (!hear.classList.contains('is-in')) hear.hidden = true; }, 200); }
    function placeHear() {
      if (hear.hidden) return;
      var b = fly.box(), w = hear.offsetWidth, h = hear.offsetHeight, x = b.left + b.width * 0.16 - w, y = b.top + b.height * 0.12;
      if (x < 8) x = b.left + b.width * 0.84;
      x = clamp(x, 8, innerWidth - w - 8); y = clamp(y, 8, innerHeight - h - 8);
      hear.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    }

    /* ================= tours (ui.tour) ================= */
    var TOUR_NAMES = { site: 'Quick tour', bid: 'How bidding works', buy: 'Buying', vendor: 'Judging a vendor', join: 'For vendors', track: 'Tracking an order' };
    function tourLabel(s) { return (s.title && s.title.length < 28 ? s.title : (TOUR_NAMES[s.id] || 'Tour')) + ' \u00b7 ' + (s.i + 1) + ' / ' + s.total + (s.mode === 'guide' && s.waitingForUser ? ' \u00b7 your turn' : ''); }
    var tourTucked = false, tourEndAt = 0;
    function setTour(s) {
      if (!s) {
        pendingDoit = null;
        if (!tourState) return;
        tourState = null; root.classList.remove('is-touring'); tourEndAt = now();
        // Stop (or the end): every bit of tour UI goes at once: the card, its "2 / 7 · your turn", the step text
        if (bubbleKind === 'tour') { bActs.innerHTML = ''; bubble.classList.remove('is-tour'); hideBubble(); }
        subCaption(null);
        if (phone() && isOpen()) peek(false);
        // the chat stepped aside for the tour: on a desktop it comes back; on a phone the page stays in view (tap him)
        if (tourTucked) { tourTucked = false; if (!phone() && !isOpen() && !gateOn) setTimeout(function () { if (!tourState && !isOpen()) open({ noFocus: true }); }, 900); }
        homeLater(4000);
        return;
      }
      // a step that arrives after Stop (a line still finishing) must not bring the tour UI back
      try { if (TR() && TR().active === null && tourState === null) return; } catch (e) { /* tours busy */ }
      var first = !tourState || tourState.id !== s.id;
      tourState = { id: s.id, title: s.title || TOUR_NAMES[s.id] || 'Tour', i: +s.i || 0, total: +s.total || 1, say: s.say || (tourState && tourState.say) || '', mode: s.mode || 'show', waitingForUser: !!s.waitingForUser };
      if (first) {
        root.classList.add('is-touring'); closeMenu({ keep: true }); hideTag();
        // the tour card in the bubble is the whole UI: the chat panel steps aside so it never covers what the tour rings
        if (isOpen()) { tourTucked = true; close({ noFocus: true, tuck: true }); }
        clearTimeout(awayTimer);
      }
      pendingDoitCheck(tourState);
      var label = tourLabel(tourState);
      if (tourState.say || !bubble.hidden) showBubble(tourState.say || bubbleText, null, { kind: 'tour', label: label, tour: tourState });
    }
    // "Do it for me" answers at once: in a guide step he may still be talking ("...Your turn: tap Vendors."), and the
    // tour only takes doIt() once it waits for the visitor. So the press cuts his line short and is held until the
    // step waits (a second or so at most), then runs. The button shows it took the press.
    var pendingDoit = null;
    function tourCmd(k) {
      var T = TR(); if (!T) return;
      if (k !== 'doit') pendingDoit = null;
      try {
        if (k === 'next') T.next();
        else if (k === 'stop') T.stop();
        else if (k === 'doit') {
          var a = T.active;
          if (a && a.mode === 'guide' && !a.waitingForUser) {
            pendingDoit = { id: a.id, i: a.i, t: now() };
            var bb = bActs.querySelector('[data-l2-tour="doit"]'); if (bb) { bb.classList.add('is-armed'); bb.setAttribute('aria-pressed', 'true'); }
            try { if (V() && V().speaking) V().stop(); } catch (e) { /* none */ }
            trace('tour-doit', { held: true, i: a.i });
          } else T.doIt();
        }
      } catch (e) { /* tour ended */ }
    }
    function pendingDoitCheck(s) {
      if (!pendingDoit) return;
      if (!s || s.id !== pendingDoit.id || s.i !== pendingDoit.i || now() - pendingDoit.t > 15000) { pendingDoit = null; return; }
      if (s.waitingForUser) { pendingDoit = null; setTimeout(function () { var T = TR(); try { if (T && T.active && T.active.waitingForUser) T.doIt(); } catch (e) { /* ended */ } }, 0); }
    }

    /* ================= greeting ================= */
    function greet() {
      U.greeted = true; saveUI();
      var d = D();
      if (d && d.greet) { try { d.greet(); return; } catch (e) { /* by hand below */ } }
      var g = null;
      try { g = brain().greet ? brain().greet(ctx()) : null; } catch (e) { g = null; }
      g = g || Stub.greet();
      greetReply(g);                                          // the greeting is part of the conversation, bubble or not
      speakLine(g.say, g.mood || 'happy', g.voice);
    }
    // C2: the other Luca was the last to speak: carry on instead of a cold greeting
    function handoff(by, last) {
      var text = 'Picking up where Luca ' + by + ' left off.';
      var k = careOf(last), chips = last && Array.isArray(last.chips) ? last.chips : null;
      U.greeted = true; saveUI();
      record('luca', text, k.care ? '<p>Picking up where <b>Luca ' + by + '</b> left off.</p>' : '<p>Picking up where <b>Luca ' + by + '</b> left off. Same brain, same conversation: ask me anything.</p>',
        chips, { intent: (k.care || k.guard) && last.intent });
      if (chips && (chips.length || k.care || k.guard)) setChips(chips, { exact: k.care || k.guard || !chips.length });
      else if (k.care || k.guard) setChips([], { exact: true });
      else refreshChips();
      if (!panelLive()) { showBubble(text, phone() ? null : chips, { mood: k.care ? 'concerned' : 'happy', kind: 'greet' }); if (!k.care && !R()) rig.gesture('wave'); }
      if (k.care) rig.mood('concerned', 8000); else rig.mood('happy', 2500);
      speakLine(text, k.care ? 'concerned' : 'happy', ['handoff.' + by]);
    }

    /* ================= drag Luca onto things ================= */
    var DROP_RX = /^(vendor|listing|compound|score|bid):.+|^(heatmap|bidboard|signals|rankings|rising|bidlist|cart|search|checkout)$/;
    var down = null;
    hit.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      down = { x: e.clientX, y: e.clientY, id: e.pointerId, t: now() };
      try { hit.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
    });
    hit.addEventListener('pointermove', function (e) {
      if (!down || e.pointerId !== down.id) return;
      if (!dragging && Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 7) startDrag(e);
      if (dragging) moveDrag(e);
    });
    // a plain tap opens the menu on the click that follows pointerup, never on pointerup itself: on a touch screen the
    // browser fires mousedown / mouseup / click after touchend, and a menu that opened on pointerup took that click on
    // whichever chip had just appeared under the finger ("Take me to vetted vendors" ran by itself)
    var dragEndAt = 0;
    hit.addEventListener('pointerup', function (e) {
      if (!down || e.pointerId !== down.id) return;
      var wasDrag = !!dragging; down = null;
      if (wasDrag) { dragEndAt = now(); endDrag(e); }
    });
    hit.addEventListener('pointercancel', function () { down = null; if (dragging) { dragEndAt = now(); cancelDrag(); } });
    hit.addEventListener('click', function (e) {
      if (now() - dragEndAt < 450) return;            // the click that ends a drag is not a tap
      tapLuca(e.detail === 0);                          // detail 0: the keyboard (Enter / Space)
    });
    hit.addEventListener('contextmenu', function (e) { if (dragging) e.preventDefault(); });
    // tapping Luca: unlock his voice (inside the gesture), then the quick menu
    var lastTap = 0;
    function tapLuca(kbd) {
      var t = now(); if (t - lastTap < 250) return; lastTap = t;
      lastAct = t;
      try { if (V()) V().unlock(); } catch (e) { /* no gesture */ }
      if (V() && V().speaking && !menuOpen) { try { V().stop(); } catch (e) { /* none */ } }
      if (menuOpen) closeMenu(); else openMenu({ byTap: true });
      if (kbd && menuOpen) setTimeout(function () { try { mIn.focus({ preventScroll: true }); } catch (e) { /* gone */ } }, 60);
    }

    function startDrag(e) {
      closeMenu({ keep: true });
      if (tourState) tourCmd('stop');
      fly.stop(); clearTimeout(awayTimer); hideBubble(); hideTag(); rig.point(null);
      try { if (V()) V().stop(); } catch (x) { /* none */ }
      dragging = { ox: fly.x - e.clientX, oy: fly.y - e.clientY, over: null, cands: [] };
      where = 'drag'; sizeT = SIZE('drag');
      fig.classList.add('is-dragging'); root.classList.add('is-dragging');
      if (phone() && isOpen()) peek(true);
      Array.prototype.forEach.call(document.querySelectorAll('[data-luca]'), function (t) {
        if (root.contains(t) || !/^(vendor|listing|compound|bid):/.test(keyOf(t) || '') || inZone(t)) return;
        var r = t.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || r.width < 30) return;
        t.setAttribute('data-l2-can', ''); dragging.cands.push(t);
      });
      ghostLabel('Drop me on a vendor, listing or compound', e.clientX, e.clientY);
    }
    function moveDrag(e) {
      var x = clamp(e.clientX + dragging.ox, 20, innerWidth - 20), y = clamp(e.clientY + dragging.oy, 60, innerHeight - 4);
      fly.drag(x, y);
      var t = dropTargetAt(e.clientX, e.clientY);
      if (t !== dragging.over) {
        if (dragging.over) dragging.over.removeAttribute('data-l2-over');
        dragging.over = t;
        if (t) { t.setAttribute('data-l2-over', ''); ghostLabel(dropVerb(keyOf(t)), e.clientX, e.clientY); rig.mood('excited', 1500); }
        else ghostLabel('Drop me on a vendor, listing or compound', e.clientX, e.clientY);
      } else ghostMove(e.clientX, e.clientY);
      autoScroll(e.clientY);
    }
    function dropTargetAt(x, y) {
      var list = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
      for (var i = 0; i < list.length; i++) {
        var n = list[i]; if (!n || root.contains(n)) continue;
        var t = n.closest && n.closest('[data-luca]');
        while (t && !DROP_RX.test(keyOf(t) || '')) t = t.parentElement && t.parentElement.closest('[data-luca]');
        if (t && !root.contains(t)) return t;
      }
      return null;
    }
    function dropVerb(key) {
      var k = (key || '').split(':')[0];
      return { vendor: 'Drop to vet this vendor', listing: 'Drop to scan this listing', compound: 'Drop to scout this compound', score: 'Drop to explain this score', bid: 'Drop to judge this bid', bidlist: 'Drop to open your Bid List', cart: 'Drop to check your cart' }[k] || 'Drop to scan this';
    }
    var scrollRAF = 0;
    function autoScroll(y) {
      cancelAnimationFrame(scrollRAF);
      var edge = 70, v = y < edge ? -(edge - y) / 4 : y > innerHeight - edge ? (y - (innerHeight - edge)) / 4 : 0;
      if (!v || !dragging) return;
      (function step() { if (!dragging) return; window.scrollBy(0, v); scrollRAF = requestAnimationFrame(step); })();
    }
    function cleanupDrag() {
      cancelAnimationFrame(scrollRAF);
      if (!dragging) return;
      dragging.cands.forEach(function (t) { t.removeAttribute('data-l2-can'); });
      if (dragging.over) dragging.over.removeAttribute('data-l2-over');
      fig.classList.remove('is-dragging'); root.classList.remove('is-dragging');
      rig.hold(null); fly.endDrag(); ghostHide();
      var d = dragging; dragging = null; return d;
    }
    function cancelDrag() { cleanupDrag(); goHome(); }
    function endDrag() {
      var d = cleanupDrag(); if (!d) return;
      var t = d.over;
      if (t) { scanAndReport(t); return; }
      // dropped on empty space: he hovers there for a bit, then heads home
      where = 'away'; awayEl = null; sizeT = SIZE('home'); fly.rest('front');
      fly.seek(fly.x, Math.min(fly.y, innerHeight - 6), 8);
      rig.mood('happy', 1500); rig.gesture('hop');
      homeLater(6000);
    }
    function scanAndReport(t) {
      var key = keyOf(t) || '';
      busy++;
      visitEl(t, 'perch').then(function () { return scan(t, R() ? 900 : 1600); }).then(function () {
        busy--;
        var q = questionFor(key);
        if (q.act) runVia([q.act]);
        if (q.ask) askVia(q.ask, 'chip');
      }, function () { busy--; });
    }
    function questionFor(key) {
      var k = key.split(':')[0], id = key.slice(k.length + 1), v, l, c;
      if (k === 'vendor') { v = G && G.vendor(id); return { ask: 'Is ' + (v ? v.name : 'this vendor') + ' legit?' }; }
      if (k === 'listing') { l = G && G.listing(id); return { ask: l ? 'Tell me about this listing: ' + l.compound + ' ' + l.size + ' from ' + l.vendor : 'Tell me about this listing' }; }
      if (k === 'compound') { c = G && G.compound(id); return { ask: 'Tell me about ' + (c ? c.name : 'this compound') }; }
      if (k === 'score') { v = G && G.vendor(id); return { ask: 'Explain ' + (v ? v.name + "'s" : 'this') + ' Grey Score' }; }
      if (k === 'bid') { var b = findBid(id); return { ask: b ? 'Should I accept the bid from ' + b.vendorName + '?' : 'Should I accept this bid?' }; }
      if (k === 'bidlist') return { act: { type: 'openBidList' }, ask: "What's on my Bid List?" };
      if (k === 'cart') return { act: { type: 'openCart' }, ask: "What's in my cart?" };
      return { ask: { heatmap: 'What does the heat map show?', bidboard: 'How are my bids looking?', signals: 'What are the market signals saying?', rankings: 'Who are the top-ranked vendors?', rising: 'Which compounds are rising fastest?', search: 'What can I search for?', checkout: 'How does checkout work here?' }[k] || 'What am I looking at here?' };
    }
    function findBid(id) {
      if (!G) return null; var out = null;
      G.bids.all().forEach(function (r) { (r.bids || []).forEach(function (b) { if (b.id === id) out = b; }); });
      return out;
    }
    function ghostLabel(text, x, y) { ghost.textContent = text; ghost.classList.add('is-on'); ghostMove(x, y); }
    function ghostMove(x, y) { ghost.style.transform = 'translate3d(' + Math.min(x + 18, innerWidth - ghost.offsetWidth - 8) + 'px,' + Math.max(8, y - 44) + 'px,0)'; }
    function ghostHide() { ghost.classList.remove('is-on'); }
    // actions from the shell's own buttons (cards in the chat, drops): the director runs them
    function runVia(acts) {
      var d = D();
      if (d && d.run) { try { return Promise.resolve(d.run(acts)); } catch (e) { return Promise.resolve(null); } }
      return Promise.resolve(null);
    }

    /* ================= drag a listing / compound onto Luca ================= */
    var ITEM_RX = /^(listing|compound|vendor):.+/;
    var dragKey = null, dragSrc = null;
    function armDraggables() {
      Array.prototype.forEach.call(document.querySelectorAll('[data-luca^="listing:"],[data-luca^="compound:"]'), function (t) {
        if (root.contains(t) || t.hasAttribute('draggable') || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
        t.setAttribute('draggable', 'true'); t.setAttribute('data-l2-drag', '');
      });
    }
    armDraggables();
    var moT = 0;
    if (window.MutationObserver) new MutationObserver(function () { clearTimeout(moT); moT = setTimeout(armDraggables, 120); }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('dragstart', function (e) {
      var t = e.target && e.target.closest && e.target.closest('[data-luca]');
      if (!t || root.contains(t) || gateOn) return;
      var key = keyOf(t); if (!ITEM_RX.test(key || '')) return;
      dragKey = key; dragSrc = t;
      try {
        e.dataTransfer.setData('application/x-grey-luca', key);
        if (!e.dataTransfer.getData('text/plain')) e.dataTransfer.setData('text/plain', itemLabel(key));
        e.dataTransfer.effectAllowed = 'copyMove';
        var pill = el('div', 'l2-dragpill', ICON.spark + '<span>' + esc(itemLabel(key)) + '</span>'); root.appendChild(pill);
        e.dataTransfer.setDragImage(pill, 18, 18); setTimeout(function () { pill.remove(); }, 0);
      } catch (x) { /* some browsers refuse custom drag images */ }
      startCatch(key);
    }, true);
    document.addEventListener('dragend', function () { if (dragKey) endCatch(true); }, true);
    function itemLabel(key) {
      var k = key.split(':')[0], id = key.slice(k.length + 1), l, c, v;
      if (k === 'listing' && G && (l = G.listing(id))) return l.compound + ' ' + l.size + ' · ' + l.vendor;
      if (k === 'compound' && G && (c = G.compound(id))) return c.name;
      if (k === 'vendor' && G && (v = G.vendor(id))) return v.name;
      return key;
    }
    function startCatch(key) {
      if (tourState) tourCmd('stop');
      closeMenu({ keep: true });
      clearTimeout(awayTimer);
      root.classList.add('is-catching'); hideTag();
      rig.hold('catch'); rig.mood('excited', 3000);
      var isV = /^vendor:/.test(key);
      drop.querySelector('.l2-drop-l').textContent = isV ? 'Drop to vet' : 'Add to Bid List';
      showBubble(isV ? 'Drop that vendor on me and I will vet them.' : 'Drop it on me and it goes on your Bid List.', null, { kind: 'catch', sticky: true, force: true });
      if (fly.busy()) fly.stop();
    }
    function endCatch(missed) {
      dragKey = null; root.classList.remove('is-catching'); drop.classList.remove('is-over');
      rig.hold(null); if (bubbleKind === 'catch') hideBubble();
      if (missed && where === 'away' && !awayEl) homeLater(1200);
    }
    drop.addEventListener('dragenter', function (e) { if (dragKey) { e.preventDefault(); drop.classList.add('is-over'); } });
    drop.addEventListener('dragover', function (e) { if (dragKey) { e.preventDefault(); try { e.dataTransfer.dropEffect = 'copy'; } catch (x) { /* ignore */ } drop.classList.add('is-over'); } });
    drop.addEventListener('dragleave', function () { drop.classList.remove('is-over'); });
    drop.addEventListener('drop', function (e) {
      e.preventDefault();
      var key = dragKey, src = dragSrc; try { key = key || e.dataTransfer.getData('application/x-grey-luca'); } catch (x) { /* ignore */ }
      endCatch(false);
      if (key) itemDropped(key, src);
    });
    // L2-12: a dropped listing goes on the list at the row's own quantity, never below its MOQ
    function qtyFrom(src, l) {
      var q = 0, inp = src && src.querySelector && src.querySelector('[data-qty] input, input[type="number"]');
      if (inp) q = parseInt(inp.value, 10) || 0;
      return Math.max(q, (l && l.moq_n) || 1, 1);
    }
    function itemDropped(key, src) {
      var k = key.split(':')[0], id = key.slice(k.length + 1);
      if (!R()) rig.gesture('hop');
      if (k === 'vendor') { var v = G && G.vendor(id); askVia('Is ' + (v ? v.name : 'this vendor') + ' legit?', 'chip'); return; }
      var item = null;
      if (k === 'listing' && G) { var l = G.listing(id); if (l) item = { compound: l.compound, size: l.size, qty: qtyFrom(src, l) }; }
      if (k === 'compound' && G) {
        var c = G.compound(id), size = c && c.sizes[c.sizes.length - 1];
        var lc = c && G.cheapest(c, size);
        if (c) item = { compound: c.name, size: size, qty: qtyFrom(src, lc) };
      }
      if (!item) return;
      selfChange = now() + 1600;
      runVia([{ type: 'bidAdd', items: [item] }]);
      if (where === 'away' && !busy) homeLater(1600);
    }
    function dropRect() {
      var b = fly.box(), pad = phone() ? 18 : 26, m = 4;
      var l = Math.max(m, b.left + b.width * 0.12 - pad), t = Math.max(m, b.top - pad);
      var r = Math.min(innerWidth - m, b.left + b.width * 0.88 + pad), btm = Math.min(innerHeight - m, b.top + b.height + pad);
      return { left: l, top: t, right: r, bottom: btm, width: r - l, height: btm - t };
    }
    function placeDrop() {
      if (!root.classList.contains('is-catching')) return;
      var d = dropRect();
      drop.style.transform = 'translate3d(' + d.left.toFixed(1) + 'px,' + d.top.toFixed(1) + 'px,0)';
      drop.style.width = d.width.toFixed(1) + 'px'; drop.style.height = d.height.toFixed(1) + 'px';
    }
    /* touch: a long press on a listing or compound "picks it up"; carry it onto Luca and let go to add it */
    var carry = null, press = null;
    function overLuca(x, y) { var d = dropRect(); return x >= d.left && x <= d.right && y >= d.top && y <= d.bottom; }
    document.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || dragging || gateOn || figHidden) return;
      var t = e.target && e.target.closest && e.target.closest('[data-l2-drag]');
      if (!t || root.contains(t)) return;
      var key = keyOf(t); if (!ITEM_RX.test(key || '')) return;
      var p0 = e.touches[0];
      press = { key: key, x: p0.clientX, y: p0.clientY, el: t, timer: setTimeout(function () {
        if (!press) return;
        carry = { key: press.key, src: press.el, pill: el('div', 'l2-dragpill l2-dragpill--carry', ICON.spark + '<span>' + esc(itemLabel(press.key)) + '</span>') };
        root.appendChild(carry.pill); movePill(press.x, press.y);
        press.el.setAttribute('data-l2-lifted', '');
        try { var sel = getSelection(); if (sel) sel.removeAllRanges(); } catch (x) { /* ignore */ }
        startCatch(carry.key);
      }, 420) };
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      var p0 = e.touches[0]; if (!p0) return;
      if (carry) {
        e.preventDefault(); movePill(p0.clientX, p0.clientY);
        drop.classList.toggle('is-over', overLuca(p0.clientX, p0.clientY));
        return;
      }
      if (press && Math.abs(p0.clientX - press.x) + Math.abs(p0.clientY - press.y) > 10) { clearTimeout(press.timer); press = null; }
    }, { passive: false });
    function endPress(e, cancelled) {
      if (press) { clearTimeout(press.timer); if (press.el) press.el.removeAttribute('data-l2-lifted'); }
      var c = carry; press = null; carry = null;
      if (!c) return;
      if (e && e.cancelable) e.preventDefault();
      var p0 = e && e.changedTouches && e.changedTouches[0], hitLuca = !cancelled && (drop.classList.contains('is-over') || (p0 && overLuca(p0.clientX, p0.clientY)));
      c.pill.remove(); endCatch(!hitLuca);
      if (hitLuca) itemDropped(c.key, c.src);
    }
    document.addEventListener('touchend', function (e) { endPress(e, false); }, { passive: false });
    document.addEventListener('touchcancel', function (e) { endPress(e, true); });
    document.addEventListener('contextmenu', function (e) { if (carry || press) e.preventDefault(); });
    function movePill(x, y) { if (carry) carry.pill.style.transform = 'translate3d(' + (x - 24) + 'px,' + (y - 58) + 'px,0)'; }

    /* ================= idle life ================= */
    var nextIdle = now() + 6500, idleMode = null, idleUntil = 0;
    addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.t = now(); } }, { passive: true });
    function idleOK() { return started && !busy && !agentBusy && !tourState && !menuOpen && !listenFull && !dragging && !dragKey && !carry && !isOpen() && !R() && !document.hidden && !gateOn && !figHidden && !U.min && !speaking; }
    function canIdle(t) { return idleOK() && !fly.busy() && t - lastAct > 7000 && bubble.hidden; }
    function idle(t) {
      if (idleMode === 'header') { if (t > idleUntil || !idleOK() || where !== 'away') { idleMode = null; if (idleOK() && where === 'away') goHome(); } return; }
      if (!canIdle(t) || t < nextIdle || where !== 'home') return;
      nextIdle = t + 11000 + Math.random() * 9000;
      var roll = Math.random();
      if (roll < 0.5 && fly.grounded) { stroll(); return; }          // a little walk along the floor and back (C5)
      if (roll < 0.7) { var h = headerPerch(); if (h) { idleMode = 'header'; idleUntil = t + 9000; where = 'away'; awayEl = null; sizeT = SIZE('perch'); fly.flyTo(h.x, h.y, { land: 'sit', to: h.fn, stick: true }); return; } }
      if (roll < 0.8) { var kx = fly.x - (fly.x > innerWidth / 2 ? 150 : -150), kb = bodyBox(kx, fly.y - 20, fly.H, 'front'); if (!zoneHit(kb, 6) && clean(cover(kb, { rows: 4 }))) { fly.flyTo(kx, fly.y - 20, { land: 'front', trick: 'kickflip', lift: 70, dur: 900 }).then(function () { if (!busy && !dragging && !tourState && !agentBusy) goHome({ dur: 900 }); }); return; } }
      if (roll < 0.9) { rig.gesture('lookaround'); return; }
      rig.gesture(Math.random() < 0.5 ? 'hop' : 'nod');
    }
    function stroll() {
      var h = closedHome(); if (h.hidden) return;
      var span = (phone() ? 70 : 130) + Math.random() * (phone() ? 60 : 150), x = h.x - span;
      var sb = bodyBox(x, h.y, h.size, 'stand');
      if (x < h.size * 0.6 || zoneHit(sb, 6) || (function (c) { return !clean(c) || c.text > 2; })(cover(sb, { rows: 4 })) || !pathClear(fly.x, x, h.y, h.size, 'walk')) return;
      where = 'stroll'; lastAct = now();
      fly.walkTo(x, h.y, { land: 'stand' }).then(function (ok) {
        if (!ok || where !== 'stroll') return;
        rig.gesture(Math.random() < 0.55 ? 'lookaround' : 'nod');
        setTimeout(function () { if (where === 'stroll') goHome(); }, 1500 + Math.random() * 1300);
      });
    }
    function headerPerch() {
      var cands = [document.querySelector('[data-luca-perch]'), document.querySelector('header'), document.querySelector('[role="banner"]')];
      for (var i = 0; i < cands.length; i++) {
        var hd = cands[i]; if (!hd || root.contains(hd) || !visible(hd)) continue;
        var r = hd.getBoundingClientRect();
        if (r.top > 64 || r.bottom < 40 || r.bottom > 200 || r.width < innerWidth * 0.6) continue;
        var W = SIZE('perch') * 240 / 270, xs = [[0, 0]];
        var band = r.bottom - 60;
        Array.prototype.forEach.call(hd.querySelectorAll('a,button,input,select,[role="button"],[role="search"]'), function (c) { var q = c.getBoundingClientRect(); if (q.width && (q.top + q.bottom) / 2 > band && q.top < r.bottom) xs.push([q.left - 4, q.right + 4]); });
        xs.push([innerWidth, innerWidth]); xs.sort(function (a, b) { return a[0] - b[0]; });
        var best = null, end = 0;
        for (var j = 0; j < xs.length; j++) { var gap = xs[j][0] - end; if (gap > W * 0.92 && (!best || gap > best.w)) best = { x: end + gap / 2, w: gap }; end = Math.max(end, xs[j][1]); }
        if (!best) continue;
        var x = clamp(best.x, W, innerWidth - W), sb = solidBox(x, r.bottom, SIZE('perch'), 'sit');
        if (zoneHit(sb, 4) || !clean(cover(sb, { rows: 4 }))) continue;
        return { x: x, y: r.bottom, fn: function () { var q = hd.getBoundingClientRect(); return q.bottom > 30 ? { x: x, y: q.bottom } : null; } };
      }
      return null;
    }

    /* ================= layout: zones, panel, home (C1) ================= */
    function relayout() {
      if (gateOn || !started) return;
      readZones();
      if (isOpen()) placePanel();
      if (!dragging && !tourState && !agentBusy && !figHidden && fly.busy() && (where === 'home' || where === 'seat' || where === 'stroll')) {
        var bn = bodyNow();
        if (zoneHit(bn, 0) > (bn.right - bn.left) * (bn.bottom - bn.top) * 0.12) { goHome(); return; }
      }
      if ((where === 'home' || where === 'seat') && !dragging) {
        var h = homeSpot();
        if ((where === 'seat') !== (isOpen() && !docked)) needHome = true;
        if (!fly.busy()) { setHidden(!!h.hidden); if (h.hidden || Math.abs(h.x - fly.x) + Math.abs(h.y - fly.y) > 26) needHome = true; else sizeT = h.size; }
      } else if ((where === 'away' || where === 'stroll' || where === 'floor') && !fly.busy() && !dragging && !tourState && !busy && !agentBusy) {
        if (zoneHit(bodyNow(), 4) > 0) goHome();
      } else if (where === 'enter' && enterTo && zoneHit(bodyBox(enterTo.x, enterTo.y, fly.H, 'front'), 6) > 0) {
        enterTo = null; goHome().then(function (ok) { if (ok) hello(); });
      }
    }
    var layT = 0;
    function layoutSoon() { relayout(); clearTimeout(layT); layT = setTimeout(relayout, 400); }
    addEventListener('grey:layout', layoutSoon);
    var scrollT = 0, coverT = 0;
    addEventListener('scroll', function () {
      // greetings and phone captions fold on the first real scroll: they never sit on what you are reading
      if (!bubble.hidden && (bubbleKind === 'greet' || (phone() && bubbleKind !== 'tour' && bubbleKind !== 'catch' && !speaking)) && Math.abs(scrollY - bubbleScroll0) > 60) hideBubble();
      clearTimeout(scrollT); scrollT = setTimeout(relayout, 160);
      clearTimeout(coverT); coverT = setTimeout(homeClear, 700);
    }, { passive: true });

    /* ================= the entry gate (C3) and page-sized modals ================= */
    var gateOn = false, gateQ = [], pendingStart = false;
    function gateUp() { return document.documentElement.getAttribute('data-gate') === 'open'; }
    function bigModal() {
      var m = document.querySelectorAll('dialog[open], [aria-modal="true"]');
      for (var i = 0; i < m.length; i++) {
        if (root.contains(m[i]) || !visible(m[i]) || m[i].closest('[data-luca-avoid]')) continue;
        var r = m[i].getBoundingClientRect();
        if (r.width * r.height > innerWidth * innerHeight * 0.5) return true;
      }
      return false;
    }
    function gated() { return gateOn || !started; }
    function checkGate() {
      var on = gateUp() || bigModal();
      if (on === gateOn) return;
      gateOn = on;
      root.classList.toggle('is-gated', on);
      if ('inert' in root) root.inert = on;
      if (on) root.setAttribute('aria-hidden', 'true'); else root.removeAttribute('aria-hidden');
      if (on) {
        hideBubble(); hideTag(); closeMenu({ keep: true }); hideHear();
        try { if (V() && V().speaking) V().stop(); } catch (e) { /* none */ }
        if (tourState) tourCmd('stop');
        if (dragging) cancelDrag();
      } else {
        if (pendingStart) { pendingStart = false; start(); }
        else layoutSoon();
        flushGate();
      }
    }
    function flushGate() {
      if (!gateQ.length) return;
      var q = gateQ; gateQ = [];
      setTimeout(function () { q.forEach(function (c) { try { PUB[c[0]].apply(null, c[1]); } catch (e) { /* ignore */ } }); }, started ? 1400 : 0);
    }
    if (window.MutationObserver) new MutationObserver(checkGate).observe(document.documentElement, { attributes: true, attributeFilter: ['data-gate'] });
    addEventListener('grey:gate', function () { setTimeout(checkGate, 0); });
    if (G) G.on('gate:accepted', function () { setTimeout(checkGate, 0); });

    /* ================= Grey events: the director narrates them (ui.reply via 'event'); the shell only reacts ================= */
    var lastBidCount = G ? G.bidList.count() : 0, lastCartCount = G ? G.cart.count() : 0, selfChange = 0;
    if (G) {
      G.on('luca:ask', function (p) { if (!D() && p && p.question) PUB.ask(p.question); });     // the director takes these when present
      G.on('bidlist:change', function (items) {
        var n = (items || []).length;
        if (n > lastBidCount && !dragging && !gateOn && !fly.busy()) { rig.gesture(R() ? null : 'cheer'); rig.mood('excited', 2200); }
        lastBidCount = n;
      });
      G.on('cart:change', function () {
        var n = G.cart.count();
        if (n > lastCartCount && !dragging && !gateOn && !fly.busy()) rig.gesture(R() ? null : 'hop');
        lastCartCount = n;
      });
      G.on('page:change', function () {
        theme(); homeAlt = null; dataCache.t = -1e9; bObsAt = -1e9; airCache = null;
        if (menuOpen) { if (menuEngaged()) { renderMenu(); if (!menuPinned) placeMenu(true); } else closeMenu({ keep: true }); }
        if (now() - lastTapAt < 5000) { clearTimeout(arriveT); arriveT = setTimeout(function () { arrive(0); }, 140); }
        // the agent (follow mode) brings him to the new page's heading; otherwise a perch that vanished sends him home
        setTimeout(function () { if (where === 'away' && awayEl && !awayEl.isConnected && !dragging && !agentBusy && !fly.busy() && now() - lastTapAt > 5000) goHome(); armDraggables(); layoutSoon(); }, 900);
      });
    }

    /* ================= global input ================= */
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var inRoot = root.contains(t);
      // belt and braces against a ghost click: a click on the menu in the first moments after it opened is not the visitor's choice
      if (inRoot && menuOpen && menu.contains(t) && now() - menuAt < 380) { e.preventDefault(); e.stopPropagation(); trace('menu', { ghost: true }); return; }
      if (inRoot) {
        var act = t.closest('[data-luca-act]');
        if (act) {
          e.preventDefault(); var a = null;
          try { a = JSON.parse(act.getAttribute('data-luca-act')); } catch (x) { a = null; }
          if (a) { lastAct = now(); selfChange = now() + 1600; try { if (V()) V().unlock(); } catch (x) { /* none */ } runVia([a]); }
          return;
        }
        var c = t.closest('[data-l2-chip]');
        if (c) { askVia(c.getAttribute('data-l2-chip'), 'chip'); return; }
        var mc = t.closest('[data-l2-mask]');
        if (mc) { var q_ = mc.getAttribute('data-l2-mask'); closeMenu({ keep: true }); askVia(q_, 'menu'); return; }
        var tg = t.closest('[data-l2-tourgo]');
        if (tg) { try { if (V()) V().unlock(); } catch (x) { /* none */ } startTour(tg.getAttribute('data-l2-tourgo'), tg.getAttribute('data-mode') || 'show'); return; }
        var tb = t.closest('[data-l2-tour]');
        if (tb) { tourCmd(tb.getAttribute('data-l2-tour')); return; }
        var b = t.closest('[data-l2]');
        if (b) {
          var k = b.getAttribute('data-l2');
          try { if (V()) V().unlock(); } catch (x) { /* none */ }
          if (k === 'close') close();
          else if (k === 'open' || k === 'chat') { hideBubble(); closeMenu({ keep: true }); open({ user: true }); }
          else if (k === 'menu') { hideBubble(); openMenu(); }
          else if (k === 'menu-x') closeMenu();
          else if (k === 'voice') { var on = b.getAttribute('aria-checked') === 'true' || b.getAttribute('aria-pressed') === 'true'; setVoice(!on); }
          else if (k === 'follow') { var fo = b.getAttribute('aria-checked') !== 'true'; setFollow(fo); }
          else if (k === 'hands') { var ho = b.getAttribute('aria-checked') !== 'true'; setHands(ho); }
          else if (k === 'talk') talk();
          else if (k === 'min') minimize();
          else if (k === 'expand') { peekOverride = true; hideBubble(); if (!isOpen()) open({ user: true }); else { panel.classList.remove('is-peek'); placePanel(); focusPanel(); scrollLog(true); } }
          return;
        }
        if (t.closest('.l2-b-x')) { if (tourState) tourCmd('stop'); else hideBubble(); return; }
        if (t.closest('.l2-bubble') && phone() && bubbleKind !== 'tour') { hideBubble(); open({ noFocus: true, user: true }); return; }   // a docked caption opens the whole answer
      }
      var q = t.closest('[data-luca-ask]');
      if (q && !t.closest('.l2-panel input')) {
        e.preventDefault();
        if (inRoot) askVia(q.getAttribute('data-luca-ask') || q.textContent, 'chip');     // a button inside one of his answers
        else if (!D()) PUB.ask(q.getAttribute('data-luca-ask') || q.textContent);         // the page's own: the director asks
      }
    });
    function setVoice(on) {
      var d = D();
      if (d && d.setVoice) d.setVoice(!!on); else if (V()) { V().enabled = !!on; }
      setTimeout(syncToggles, 0);
    }
    function setFollow(on) {
      var d = D();
      if (d && d.setFollow) d.setFollow(!!on); else if (AG()) AG().follow = !!on;
      setTimeout(syncToggles, 0);
    }
    function setHands(on) {
      var d = D();
      if (d && d.listen) d.listen(on ? 'handsfree' : 'off');
      else if (V()) { if (on) V().listen({ mode: 'handsfree' }); else { try { V().listen({ mode: 'once' }).stop(); } catch (e) { /* none */ } } }
      setTimeout(syncToggles, 60);
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); var v = input.value; input.value = ''; askVia(v, 'type', { from: 'panel' }); });
    mForm.addEventListener('submit', function (e) { e.preventDefault(); var v = mIn.value; mIn.value = ''; if (!v.trim()) return; closeMenu({ keep: true }); askVia(v, 'type', { from: 'menu' }); });
    input.addEventListener('focus', function () { if (phone()) { panel.classList.remove('is-peek'); placePanel(); } });
    panel.addEventListener('pointerdown', function () { if (panel.classList.contains('is-peek')) { panel.classList.remove('is-peek'); placePanel(); } });
    document.addEventListener('pointerdown', function (e) { if (menuOpen && !root.contains(e.target)) closeMenu({ keep: true }); }, true);
    document.addEventListener('keydown', function (e) {
      // only the visitor's own keys: the agent dispatches a synthetic Escape to close a page drawer mid-plan, and that
      // must never stop the tour or close the chat it is running for
      if (!e.isTrusted) return;
      if (e.key === 'Escape') {
        if (menuOpen) { e.preventDefault(); closeMenu(); return; }
        if (tourState) { e.preventDefault(); tourCmd('stop'); return; }
        if (dragging) { cancelDrag(); return; }
        if (isOpen() && (panel.contains(document.activeElement) || document.activeElement === document.body || document.activeElement === hit)) {
          e.preventDefault();
          var inside = panel.contains(document.activeElement);
          close();
          if (!inside && !gateOn && !figHidden) { try { hit.focus({ preventScroll: true }); } catch (x) { /* ignore */ } }
          return;
        }
        if (!bubble.hidden) hideBubble();
      }
      if (tourState && e.key === 'ArrowRight' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); tourCmd('next'); }
    });
    addEventListener('resize', function () {
      homeAlt = null;
      sizeT = where === 'seat' ? SIZE('seat') : where === 'away' ? SIZE('perch') : homeSpot().size;
      layoutSoon(); placeMenu(true);
    });

    /* ================= the loop ================= */
    var last = now(), coverCheck = 0, layCheck = 0, seated = false;
    var clearCheck = 0, guardAt = 0;
    function frame(t) {
      var dt = Math.min(64, t - last); last = t;
      if (t - layCheck > 600) { layCheck = t; checkGate(); if (started && !gateOn) relayout(); }
      // the page changes under him (images load, a hero animates in, a live ticker): every few seconds at home he checks
      // he is not standing on a control, a figure or a headline number
      if (t - clearCheck > 2600) { clearCheck = t; if (started && !gateOn && where === 'home' && !busy && !agentBusy && !tourState && !menuOpen) homeClear(); }
      if (Math.abs(sizeT - sizeNow) > 0.4) { sizeNow += (sizeT - sizeNow) * (1 - Math.exp(-dt / 110)); fly.setHeight(sizeNow); }
      if (started && !gateOn) {
        if (needHome && !fly.busy() && !dragging && !busy && !tourState && !agentBusy && (where === 'home' || where === 'seat')) goHome();
        // a perch that scrolls away: he lets go and drops to the floor; one that vanished or got covered: home
        if (where === 'away' && awayEl && !fly.busy() && !dragging) {
          if (!awayEl.isConnected) {
            // the page changed under him after his own tap: on to the new page's heading (arrive); otherwise home
            if (!agentBusy) { if (now() - lastTapAt < 5000 && !tourState) { awayEl = null; clearTimeout(arriveT); arrive(0, 16); } else goHome(); }
          }
          else {
            var r = awayEl.getBoundingClientRect(), hb = awayPinned ? 0 : headerBottom();
            if (r.bottom < hb + 20 || r.top > innerHeight - 10 || (awayFn && !awayFn()) || letGoAt) letGo();
            else { letGoAt = 0; if (t - coverCheck > 400 && !tourState && !agentBusy) { coverCheck = t; if (obscured(awayEl) && !inZone(awayEl)) goHome(); } }
          }
        }
        // wherever he stands, nothing may slide over him or sit under him: a popover that opened over him (the guide's
        // size picker), a chart or a tooltip that rendered late. During a plan only a no-go zone moves him (his next trip
        // is already on its way); between tour steps and after a plan, any control, figure or tooltip under him does too
        if ((where === 'away' || where === 'floor') && !fly.busy() && !dragging && t - guardAt > 700 && now() > tapGuard) {
          guardAt = t;
          var gbx = solidBox(fly.x, fly.y, fly.H, rig.poseName), gz = zoneHit(gbx, 2) > 0;
          // a page tooltip that opened at his side (the heat map's country card while he explains it) moves him even
          // mid-plan: he never stands on the card he is talking about
          var gt = false, tps = tipRects(), pad = { left: gbx.left - 6, top: gbx.top - 6, right: gbx.right + 6, bottom: gbx.bottom + 6 };
          for (var gi = 0; gi < tps.length; gi++) if (ov(pad, tps[gi]) > 0) gt = true;
          // the page scrolled under the thing he shows (a long bid board): his spot rode up under the pinned header or
          // off the top of the screen. He finds a new spot by it at once, plan or not
          var ghb = awayPinned ? 0 : headerBottom(), gout = gbx.top < Math.max(0, ghb) - 4 || gbx.bottom > innerHeight + 4 || gbx.left < -4 || gbx.right > innerWidth + 4;
          if (gz || gt || gout || (!agentBusy && cover(gbx, { rows: 5, skip: awayEl && awayEl.isConnected ? awayEl : null }).hard)) {
            trace('guard', { zone: gz, tip: gt, out: gout, at: [Math.round(fly.x), Math.round(fly.y)] });
            relocate(awayEl && awayEl.isConnected ? awayEl : null);
          }
        }
        idle(t);
      }
      if (aimFn) aimFn();
      if (t > lookHold && !aimFn) {
        var hpt = fly.pt(120, 92);
        if (menuOpen) rig.lookAt(-60, -120);
        else if (mouse.x >= 0 && t - mouse.t < 4000) rig.lookAt(mouse.x - hpt.x, mouse.y - hpt.y);
        else if (isOpen()) rig.lookAt(phone() ? 40 : 60, 160);
        else rig.lookAt(0, 30);
      }
      if (listenState !== 'off' && rig.holdName === 'listen' && fly.busy()) rig.hold(null);
      fly.frame(dt);
      rig.tick(dt / 1000);
      var st = where === 'seat' && !fly.busy() && isOpen() && !docked && !figHidden;
      if (st !== seated) { seated = st; root.classList.toggle('is-seated', st); }
      if (fx.length) updateFx(t);
      if (!bubble.hidden) { placeBubble(); if (!bubbleHold && t > bubbleUntil && bubble.classList.contains('is-in')) hideBubble(); }
      if (menuOpen && !menuPinned) placeMenu();
      placeHear(); placeTag(); placeDrop();
      requestAnimationFrame(frame);
    }

    /* ================= the director's view of this shell ================= */
    var body = {
      travelTo: function (t, o) { return bodyTravel(t, o); },
      tap: function (e) { return gated() ? Promise.resolve() : tapAnim(e); },
      point: function (e) { if (!gated()) bodyPoint(e); },
      say: function (text, mood) { return gated() ? Promise.resolve('gated') : sayLine(text, mood); },
      idle: function () { bodyIdle(); },
      emote: function (m) { if (!gated()) emote(m); }
    };
    var ui = {
      reply: function (r, o) { renderReply(r, o); },
      caption: function (text, o) { noteGloss(text, o && o.gloss); if (o && o.of === 'event') eventText = String(text || '').trim(); showCaption(text, o); },
      // round 3: drop the bubble while it still shows a narration line (the director: on a page change or an expiry)
      clear: function (of) { if (bubble.hidden || bubbleKind === 'tour') return; if (!of || (of === 'event' && eventText && bubbleText === eventText)) { eventText = ''; hideBubble(); } },
      menu: function (on) { if (on === false) closeMenu(); else openMenu({ noFocus: !mqFine.matches }); },
      listening: function (p) { setListening(p); },
      tour: function (s) { setTour(s); },
      hide: function () {     // "go away" / "hide": small, quiet, at home until tapped
        closeMenu({ keep: true }); hideHear(); if (tourState) tourCmd('stop');
        U.min = true; saveUI(); minSayUntil = now() + 3000;
        if (isOpen()) close({ noFocus: true });
        goHome();
      },
      busy: function (on) {
        agentBusy = !!on; root.classList.toggle('is-busy', agentBusy);
        if (agentBusy) { clearTimeout(awayTimer); idleMode = null; if (where === 'stroll') where = 'home'; }
        else if (where === 'away' || where === 'floor') homeLater(tourState ? 6000 : 9000);
        else if (phone() && isOpen() && !tourState) setTimeout(function () { if (!agentBusy) peek(true); }, 0);
      }
    };
    var registered = false;
    function register() {
      var d = D();
      if (d && d.register) { try { d.register({ persona: 2, body: body, ui: ui }); registered = true; trace('register', { via: 'director' }); return true; } catch (e) { /* retry */ } }
      return false;
    }
    (function reg(n) {
      if (register()) return;
      if (n === 40 && AG() && !D()) { try { AG().register(body); trace('register', { via: 'agent' }); } catch (e) { /* none */ } }   // no director (stand-alone): the agent at least
      if (n < 120) setTimeout(function () { reg(n + 1); }, 100);
    })(0);
    // a director that loads (or reloads) later takes the shell again
    addEventListener('luca:director', function () { register(); });

    /* ================= start ================= */
    var PUB = {
      open: function (o) { if (gateOn || !started) { gateQ.push(['open', [o]]); return; } open({ user: true, noFocus: !!(o && o.noFocus) }); },
      close: function (o) { close(o); },
      toggle: function () { if (gateOn || !started) return; toggle(); },
      ask: function (t, o) { if (gateOn || !started) { gateQ.push(['ask', [t, o]]); return Promise.resolve(); } return askVia(t, (o && o.via) || 'chip'); },
      say: function (t, m) { if (gateOn || !started) { gateQ.push(['say', [t, m]]); return Promise.resolve(); } return sayLine(t, m); },
      walkTo: function (t) { if (gateOn || !started) return Promise.resolve(false); var e = findTarget(t); return e ? visitEl(e, 'perch') : Promise.resolve(false); },
      point: function (t) { if (gateOn || !started) return Promise.resolve(false); var e = findTarget(t); if (!e) return Promise.resolve(false); return visitEl(e, 'beside').then(function (ok) { bodyPoint(e); return ok; }); },
      highlight: function (t) { if (gateOn || !started) return false; var e = findTarget(t); if (!e) return false; ring(e, 3000); lookTo(e); return true; },
      tour: function (id, mode) { if (gateOn || !started) return; startTour(id || 'site', mode || 'show'); },
      minimize: minimize,
      menu: function (on) { if (gateOn || !started) return; if (on === false) closeMenu(); else openMenu(); }
    };
    API.open = PUB.open; API.close = PUB.close; API.toggle = PUB.toggle; API.isOpen = function () { return !gateOn && (panelLive() || menuOpen); };
    API.ask = PUB.ask; API.say = PUB.say; API.walkTo = PUB.walkTo; API.point = PUB.point; API.highlight = PUB.highlight; API.tour = PUB.tour; API.minimize = PUB.minimize; API.menu = PUB.menu;
    API.body = body; API.ui = ui;
    API._debug = { rig: rig, fly: fly, ui: U, transcript: transcript, findTarget: findTarget, obscured: obscured, scanAndReport: scanAndReport, itemDropped: itemDropped, goHome: goHome,
      spotFor: function (t, mode) { var e = findTarget(t); return e ? spotFor(e, mode || 'perch', true) : null; }, cover: function (x, y, H, pose) { return cover(bodyBox(x, y, H || fly.H, pose || 'front')); },
      zones: function () { return readZones().map(function (z) { return [Math.round(z.left), Math.round(z.top), Math.round(z.right), Math.round(z.bottom)]; }); },
      mouth: function () { return { levels: lvCount, max: Math.round(lvMax * 100) / 100, shapes: Object.keys(shapes), src: lvSrc, speaking: speaking, jaw: rig.lvS ? Math.round(rig.lvS * 100) / 100 : 0, shape: rig.lvShape }; },
      homeClear: homeClear, dropToFloor: dropToFloor, bubbleScores: function () { return bScores; },
      awayInfo: function () { if (!awayEl) return null; var r = awayEl.getBoundingClientRect(); window.__awayEl = awayEl; return { tag: awayEl.tagName, cls: String(awayEl.className).slice(0, 60), key: keyOf(awayEl), text: (awayEl.textContent || '').trim().slice(0, 40), r: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], spot: spotFor(awayEl, 'beside', true) }; },
      textHas: function (q) { return textEls().concat(dataEls()).filter(function (e) { return (e.textContent || '').indexOf(q) >= 0; }).map(function (e) { var r = e.getBoundingClientRect(); return e.tagName + '@' + Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.width) + 'x' + Math.round(r.height); }); },
      ink: function (x, y, H) { var b = bodyBox(x, y, H || fly.H, 'front'); return [Math.round(inkOver(b)), Math.round((b.right - b.left) * (b.bottom - b.top)), JSON.stringify(b)]; },
      dataEls: function () { return dataEls().map(function (e) { var r = e.getBoundingClientRect(); return e.className + ':' + (e.textContent || '').slice(0, 20) + '@' + Math.round(r.left) + ',' + Math.round(r.top); }); },
      bubbleObs: function (x, y) {
        var r = { left: x, top: y, right: x + bubble.offsetWidth, bottom: y + bubble.offsetHeight }, o = bubbleObstacles();
        return o.filter(function (q) { return ov(r, q) > 0; }).map(function (q) { var e = q.el; return (e ? e.tagName + '.' + String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).split(' ')[0] : 'rect') + ' w' + q.w + ' a' + Math.round(ov(r, q)); });
      }, registered: function () { return registered; },
      state: function () { var b = bodyNow(); return { where: where, flyBusy: fly.busy(), bpos: bubblePos ? [Math.round(bubblePos[0]), Math.round(bubblePos[1])] : null, docked: docked, gated: gateOn, started: started, hidden: figHidden, pose: rig.poseName, x: Math.round(fly.x), y: Math.round(fly.y), H: Math.round(fly.H), walking: fly.walking(), falling: fly.falling(), grounded: fly.grounded, bubble: bubble.hidden ? null : { side: bubbleSide, kind: bubbleKind, text: bubbleText }, menu: menuOpen, listen: listenState, busy: agentBusy, tour: tourState ? tourState.id + ' ' + (tourState.i + 1) + '/' + tourState.total : null, chips: chipsNow.slice(), box: [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)], away: awayEl ? (keyOf(awayEl) || awayEl.tagName) : null, panel: isOpen() ? (docked ? 'docked' : panel.classList.contains('is-peek') ? 'peek' : 'open') : 'closed' }; },
      stroll: stroll };

    // who spoke last decides the opener: the other Luca (hand-off), nobody (first visit: he walks in and says hi), or us (quiet)
    var tr0 = transcript(), lastL = null;
    for (var ti = tr0.length - 1; ti >= 0; ti--) if (tr0[ti].who === 'luca') { lastL = tr0[ti]; break; }
    var handBy = lastL && lastL.by && +lastL.by !== 2 ? +lastL.by : 0;
    var firstVisit = !U.greeted && !tr0.length;

    function hello() {
      if (gateOn) { setTimeout(hello, 900); return; }
      if (handBy) { handoff(handBy, lastL); handBy = 0; return; }
      if (!isOpen() && !U.greeted && !transcript().length) greet();
    }
    // C5: on a first visit he walks in from the side, says hi, then strolls back to his corner. He stops only where
    // nothing would be covered (B's hero stat "16" sat right where he used to stop)
    var enterTo = null;
    function entrance() {
      if (R()) { placeHome(); setTimeout(hello, 700); return; }
      var hs = closedHome();
      if (hs.hidden) { placeHome(); return; }
      var H = hs.size; sizeT = sizeNow = H; fly.setHeight(H);
      // where he stops to say hi: only where he covers nothing at all (no card heading, no line of a card's copy).
      // Worked out again as he sets off, once the page has faded in (a card still at opacity 0 hides its words)
      var greetX = function () {
        var want = phone() ? innerWidth * 0.5 : innerWidth - Math.min(340, innerWidth * 0.3);
        for (var x = want; x <= hs.x; x += 22) {
          var b = bodyBox(x, hs.y, H, 'front'), cv = zoneHit(b, 6) ? null : cover({ left: b.left - 8, top: b.top - 6, right: b.right + 8, bottom: b.bottom }, { rows: 6 });
          if (cv && clean(cv) && cv.text === 0 && !cv.ctl && inkOver(b) <= (b.right - b.left) * (b.bottom - b.top) * 0.01) return x;
        }
        return hs.x;
      };
      var gx = greetX();
      fly.place(innerWidth + fly.W * 0.62, hs.y, 'stand'); fly.grounded = true; fly.rest('stand', -1); rig.face(-1);
      where = 'enter'; enterTo = { x: gx, y: hs.y };
      setTimeout(function () {
        if (where !== 'enter' || !enterTo) return;
        gx = greetX(); enterTo.x = gx;
        fly.walkTo(gx, hs.y, { land: 'front', speed: 1.2 }).then(function (ok) {
          if (!ok || where !== 'enter') return;
          enterTo = null; where = Math.abs(gx - hs.x) < 2 ? 'home' : 'away';
          if (where === 'home') fly.track(homeTrack);
          hello();
          if (where === 'away') homeLater(phone() ? 3800 : 2600);
        });
      }, 650);
    }
    function start() {
      if (started) return;
      started = true;
      readZones();
      // a phone keeps the page in view on load: the chat (and its whole transcript) is one tap away, never a sheet
      // that comes back over the new page by itself
      if (U.open && phone()) { U.open = false; saveUI(); }
      if (U.open) {
        panel.hidden = false; panel.classList.add('is-open', 'is-instant'); root.classList.add('is-open');
        restore(); placePanel(); placeHome(); attentive();
        setTimeout(function () { panel.classList.remove('is-instant'); }, 50);
        if (handBy) setTimeout(hello, 500);
      } else if (firstVisit) entrance();
      else {
        placeHome();
        if (!logReady) refreshChips();
        if (handBy) setTimeout(hello, 800);
        setTimeout(homeClear, 900);
      }
    }

    checkGate();
    if (gateOn) { pendingStart = true; fly.place(innerWidth + 200, floorY(), 'front'); }
    else start();
    requestAnimationFrame(function (t) { last = t; frame(t); });
    queue.forEach(function (c) { try { (PUB[c[0]] || API[c[0]]).apply(null, c[1]); } catch (e) { /* ignore */ } });
    queue = [];
  }

  /* ================= tiny stub (only when window.LucaBrain is missing: a stand-alone demo) ================= */
  var Stub = {
    greet: function () {
      return { say: "Hey, I'm Luca. I scout vendors, prices and lab reports for you. Tap me for ideas, or drag me onto any card.", mood: 'happy',
        chips: ['Who has the best testing?', 'Cheapest Retatrutide 10mg', 'Take me to vetted vendors'] };
    },
    suggest: function (ctx) {
      var r = ctx && ctx.page ? ctx.page.route : 'home';
      if (r === 'vendor') return ['Is this vendor legit?', 'Cheapest listing here', 'Who tests better?'];
      if (r === 'compound') return ['Who has it cheapest?', 'Best-tested source', 'Add it to my Bid List'];
      return ['Who has the best testing?', 'Cheapest Retatrutide 10mg', 'Take me to vetted vendors'];
    },
    ask: function () { return { say: 'I can compare prices, vet vendors and read lab reports once my brain is loaded. Research use only.', mood: 'neutral', chips: [] }; }
  };
})();

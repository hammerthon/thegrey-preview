/* Luca 1 · "Concierge" — the walker. Shell for The Grey concept preview (window.Luca; ROUND-2 "Round 2b contract").
   He lives on the bottom edge of the viewport and walks there. Asked to go somewhere he walks under it and hops up onto
   its top edge (by way of a ledge in between for a tall climb), hops from card to card, or leaps up and hangs from the
   sticky header to reach a link in it. His perch stays attached while the page scrolls; he drops to the floor when it
   leaves the view. A tap is a visible press: a stomp on the button he stands on, a reach, or a spark from his fingertip.
   He never parks on a control, a link or a figure, and steps out of drawers, dialogs and the switcher (FIX-ROUND C1).

   Round 2b split: window.LucaDirector owns asking, actions, voice, tours, follow mode and the mic. This shell renders and
   moves: it registers {persona: 1, body, ui} with the director.
     body: travelTo(elOrRect, {how, near, why}), tap(el), point(el), say(text, mood), idle(), emote(mood)
     ui:   reply(reply, {via}), caption(text, {mood, ms}), menu(open), listening({state, interim}), tour(state|null), busy(on)
   Click him: a quick menu (a tip, suggestion chips, a big Talk button, "Ask or tell me what to do...", Voice and Follow
   switches, tours, Open chat). Chat panel, shared transcript (C2), entry gate (C3), chips rules (C4) and the bid-board
   peek are kept from round 1. His mouth follows the real amplitude of the clip (LucaVoice speak:level).
   Files: luca-1-art.js (SVG + rig) and luca-1-engine.js (animation) are loaded from this folder when missing.
   Stage mode (cover iframe): set window.LUCA1_MODE = 'stage' before loading; see stage.html. */
(function () {
  'use strict';
  var W = window, D = document;
  if (W.Luca && W.Luca.__shell) return;

  var ME = D.currentScript && D.currentScript.src;
  var BASE = ME ? ME.replace(/[^\/]*$/, '') : (W.LUCA1_BASE || 'luca/luca-1/');
  function load(src) {
    return new Promise(function (res, rej) {
      var s = D.createElement('script'); s.src = src; s.async = false;
      s.onload = res; s.onerror = function () { rej(new Error('Luca 1: could not load ' + src)); };
      (D.head || D.documentElement).appendChild(s);
    });
  }
  var ready = (W.LucaOneArt ? Promise.resolve() : load(BASE + 'luca-1-art.js'))
    .then(function () { return W.LucaOneEngine ? null : load(BASE + 'luca-1-engine.js'); });

  function domReady(fn) { if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); }
  ready.then(function () { domReady(W.LUCA1_MODE === 'stage' ? bootStage : boot); }, function (e) { console.warn(e.message); });

  // ---------------- small helpers ----------------
  var RMQ = W.matchMedia ? W.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function reduced() { return !!RMQ.matches; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function frame() { return new Promise(function (r) { requestAnimationFrame(function () { r(); }); }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function plain(html) { var d = D.createElement('div'); d.innerHTML = html || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
  var SS = {
    get: function (k, d) { try { var v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };
  // One conversation for both Lucas (FIX-ROUND C2): sessionStorage 'grey.luca.transcript' holds
  // [{who:'luca'|'user', by:1|2, text, html?, chips?, t}] (last 60). Each shell keeps only its own UI state.
  var K_T = 'grey.luca.transcript', K_OLD = 'grey.luca.chat', K_STATE = 'grey.luca1.state', T_MAX = 60;
  function loadTranscript() {
    var t = SS.get(K_T, null);
    if (!Array.isArray(t)) {
      t = [];
      var old = SS.get(K_OLD, null);   // one-time migration of Luca 1's old per-shell log
      if (Array.isArray(old)) t = old.map(function (m) { var o = {}; for (var k in m) o[k] = m[k]; o.who = m.who === 'me' ? 'user' : 'luca'; o.by = 1; if (!Array.isArray(o.chips)) delete o.chips; return o; }).slice(-T_MAX);
      SS.set(K_T, t);
    }
    try { sessionStorage.removeItem(K_OLD); } catch (e) { /* private mode */ }
    return t.filter(function (m) { return m && (m.who === 'luca' || m.who === 'user' || m.who === 'me'); });
  }
  var ICON = {
    voice: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M3.5 8v4h3l4 3.2V4.8l-4 3.2z" fill="currentColor"/><path class="l1-wave1" d="M13.2 7.4a3.6 3.6 0 0 1 0 5.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path class="l1-wave2" d="M15.4 5.4a6.4 6.4 0 0 1 0 9.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    clear: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4.5 10a5.5 5.5 0 1 0 1.7-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M5.6 3.2v3.4H9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    min: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5 11.5h10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    close: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5.5 5.5l9 9M14.5 5.5l-9 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    send: '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 10h11M10.5 5.5 15 10l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    mic: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="8.6" y="3" width="6.8" height="11.6" rx="3.4" fill="currentColor"/><path d="M5.6 11.2a6.4 6.4 0 0 0 12.8 0M12 17.6V21M8.6 21h6.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    chat: '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h7A2.5 2.5 0 0 1 16 5.5v5a2.5 2.5 0 0 1-2.5 2.5H9l-3.6 3v-3H6.5A2.5 2.5 0 0 1 4 10.5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    arrow: '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M5 10h9M10.5 6 14.5 10l-4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    play: '<svg viewBox="0 0 20 20" width="12" height="12" aria-hidden="true"><path d="M6.5 4.6v10.8L15 10z" fill="currentColor"/></svg>'
  };

  // ---------------- tiny stand-in brain (only when window.LucaBrain is missing): a greeting and chips, nothing else ----------------
  var STUB = {
    __stub: true,
    greet: function () { return { say: 'Hi, I\u2019m Luca, your personal shopper. Tell me what\u2019s on your list and I\u2019ll find who has it, tested and in stock.', mood: 'happy', chips: ['Take me to vetted vendors', 'Who has the best testing?', 'How does bidding work?'] }; },
    suggest: function () { return ['Take me to vetted vendors', 'Who has the best testing?', 'How does bidding work?']; },
    reset: function () {}
  };
  function brain() { return W.LucaBrain || STUB; }

  // ---------------- stage mode (cover iframe): just the character performing ----------------
  function bootStage() {
    var Art = W.LucaOneArt, Eng = W.LucaOneEngine;
    D.documentElement.classList.add('l1-stage-doc');
    var q = new URLSearchParams(location.search);
    var root = D.createElement('div'); root.className = 'l1-stage'; D.body.appendChild(root);
    var fig = D.createElement('div'); fig.className = 'l1-char l1-char--stage'; fig.setAttribute('role', 'img'); fig.setAttribute('aria-label', 'Luca, The Grey\u2019s personal shopper, walking and waving');
    fig.innerHTML = '<span class="l1-fig">' + Art.svg('st-') + '</span>'; root.appendChild(fig);
    var actor, H;
    function size() {
      H = +(q.get('h')) || clamp(Math.min((innerHeight - 10) * .78, innerWidth * .9), 56, 260);   // headroom for the hop
      fig.style.width = (H * 200 / 320) + 'px'; fig.style.height = H + 'px';
      if (actor) actor.setScale(H / 320);
    }
    size();
    actor = new Eng.Actor(fig.querySelector('svg'), { scale: H / 320, reduced: reduced() });
    function floor() { return innerHeight - 6; }
    actor.x = innerWidth * .5; actor.y = floor();
    addEventListener('resize', function () { size(); actor.y = floor(); actor.x = clamp(actor.x, 40, innerWidth - 40); });
    var last = performance.now();
    function place() {
      var w = H * 200 / 320, tx = actor.x - w / 2, ty = actor.y - H * 313 / 320;
      fig.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0)';
    }
    (function loop(now) {
      var dt = Math.min(.05, (now - last) / 1000); last = now;
      actor.tick(dt); place();
      requestAnimationFrame(loop);
    })(last);
    var RM = reduced();
    function spot(f) { return clamp(innerWidth * f, H * .4, innerWidth - H * .4); }
    async function go(x, o) {
      if (RM) { fig.style.opacity = 0; await wait(260); actor.x = x; place(); fig.style.opacity = 1; await wait(260); return; }
      await actor.walkTo(x, o);
    }
    var bag = 0;
    (async function show() {
      await wait(500);
      for (;;) {
        await go(spot(.76), { leisure: true, faceEnd: -1 }); actor.gesture('hello', { dur: 1.8 }); actor.mood('happy', 2.4); await wait(2100);
        actor.gesture('checkBag'); bag = (bag % 5) + 1; await wait(900); actor.setBag(bag); await wait(1200);
        await go(spot(.24), { faceEnd: 1 }); actor.gesture('pointUp', { dur: 1.6 }); actor.talk(1.4); await wait(1900);
        actor.mood('thinking', 1.8); await wait(1900); actor.mood('happy', 1.6);
        if (!RM) { await actor.hopTo(actor.x, actor.y, { h: H * .28 }); }
        actor.mood('excited', 1.8); await wait(1900);
        await go(spot(.52), { leisure: true, faceEnd: 0 }); actor.mood('proud', 2.2); actor.talk(1.6); await wait(2400);
      }
    })();
  }

  // ---------------- the full shell ----------------
  function boot() {
    var Art = W.LucaOneArt, Eng = W.LucaOneEngine, Grey = W.Grey;
    var RM = reduced();
    var st = SS.get(K_STATE, {}) || {};
    var conv = loadTranscript();
    var state = { open: false, min: !!st.min, perch: null, hang: null, peek: false, busyActions: 0, lastPointer: 0, mx: -1, my: -1, drag: null,
      hl: null, compact: false, away: false, gated: false, reopen: false, userExpanded: false, autoPeek: false, unread: false,
      lastFloorX: 0, menu: false, listen: 'idle', interim: '', tour: null, busy: false, pending: null };
    var gateQueue = [];

    // ---- DOM ----
    var root = D.createElement('div');
    root.className = 'l1-root' + (isDark() ? ' l1-dark' : '');
    root.setAttribute('data-luca-ui', '1');
    root.innerHTML =
      '<div class="l1-hl" aria-hidden="true"></div>' +
      '<div class="l1-burst" aria-hidden="true"></div>' +
      '<i class="l1-tapfx" aria-hidden="true"></i>' +
      // one speech card beside him: a tour header, the line he is saying (or thinking dots), the live transcript while he
      // listens, a few chips, and the tour buttons. Each part shows only when it has something to show.
      '<div class="l1-bubble" hidden>' +
        '<div class="l1-tourhead" hidden><div class="l1-tour-top"><span class="l1-tour-k"></span><span class="l1-tour-n"></span></div><p class="l1-tour-title"></p><span class="l1-tour-prog" aria-hidden="true"><i></i></span></div>' +
        '<button type="button" class="l1-say"><span class="l1-bubble-t"></span><span class="l1-bubble-g" lang="en" hidden></span><span class="l1-think" aria-hidden="true"><i></i><i></i><i></i></span></button>' +
        '<div class="l1-hear" hidden><span class="l1-hear-mic" aria-hidden="true">' + ICON.mic + '</span><span class="l1-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="l1-hear-t">Listening\u2026</span></div>' +
        '<div class="l1-bchips" role="group" aria-label="Suggestions" hidden></div>' +
        '<div class="l1-tour-acts" hidden><button type="button" class="l1-tbtn l1-tbtn--do" data-tour="doit">Do it for me</button><button type="button" class="l1-tbtn l1-tbtn--next" data-tour="next">Next' + ICON.arrow + '</button><button type="button" class="l1-tbtn l1-tbtn--stop" data-tour="stop">Stop</button></div>' +
      '</div>' +
      '<button type="button" class="l1-char" aria-haspopup="dialog" aria-expanded="false" aria-controls="l1-menu"><span class="l1-halo" aria-hidden="true"></span><span class="l1-fig">' + Art.svg('l1-') + '</span><span class="l1-badge" aria-hidden="true"></span><span class="l1-sr">Luca, your personal shopper. Open his menu.</span></button>' +
      // compact: when there is no free floor (a drawer, menu or action bar fills it) he tucks into a small tab at a free edge
      '<button type="button" class="l1-tab" aria-haspopup="dialog" aria-controls="l1-menu" hidden><span class="l1-tab-ava" aria-hidden="true">' + Art.svg('l1t-', { viewBox: '28 14 144 144' }) + '</span><span class="l1-badge" aria-hidden="true"></span><span class="l1-sr">Luca is tucked out of the way. Open his menu.</span></button>' +
      // the quick menu (ROUND-2 feature 4)
      '<div class="l1-menu" id="l1-menu" role="dialog" aria-modal="false" aria-labelledby="l1-m-name" hidden>' +
        '<div class="l1-m-head">' +
          '<span class="l1-m-ava" aria-hidden="true">' + Art.svg('l1m-', { viewBox: '38 10 124 124' }) + '</span>' +
          '<div class="l1-m-id"><p class="l1-m-k">Luca <span aria-hidden="true">\u00b7</span> Personal shopper</p><p class="l1-m-name" id="l1-m-name">How may I help?</p></div>' +
          '<button type="button" class="l1-ic l1-m-x" aria-label="Close Luca\u2019s menu">' + ICON.close + '</button>' +
        '</div>' +
        '<p class="l1-m-tip"><span class="l1-dot" aria-hidden="true"></span><span class="l1-m-tipt"></span></p>' +
        '<div class="l1-m-ask">' +
          '<button type="button" class="l1-m-talk" aria-pressed="false" title="Voice uses your browser\u2019s speech service."><span class="l1-m-talk-c">' + ICON.mic + '</span><span class="l1-m-talk-l"><b>Talk</b><span class="l1-m-talk-s">Say what you need. I\u2019ll do the clicking.</span></span></button>' +
          '<form class="l1-m-form" autocomplete="off"><label class="l1-sr" for="l1-m-in">Ask or tell Luca what to do</label>' +
            '<input id="l1-m-in" type="text" maxlength="300" placeholder="Ask or tell me what to do\u2026" enterkeyhint="send" autocomplete="off" spellcheck="false">' +
            '<button type="submit" class="l1-m-send" aria-label="Send">' + ICON.send + '</button></form>' +
        '</div>' +
        '<div class="l1-m-sec"><div class="l1-m-chips" role="group" aria-label="Suggestions"></div></div>' +
        '<div class="l1-m-sec l1-m-toursec"><p class="l1-m-k">Walk me through it</p><div class="l1-m-tours"></div></div>' +
        '<div class="l1-m-foot">' +
          '<button type="button" class="l1-sw" role="switch" aria-checked="false" data-sw="voice"><span class="l1-sw-t" aria-hidden="true"><i></i></span>Voice</button>' +
          '<button type="button" class="l1-sw" role="switch" aria-checked="true" data-sw="follow"><span class="l1-sw-t" aria-hidden="true"><i></i></span>Follow me</button>' +
          '<button type="button" class="l1-m-chat">' + ICON.chat + '<span>Open chat</span></button>' +
        '</div>' +
      '</div>' +
      '<section class="l1-panel" id="l1-panel" role="dialog" aria-modal="false" aria-labelledby="l1-title" tabindex="-1" hidden>' +
        '<span class="l1-tail" aria-hidden="true"></span>' +
        '<header class="l1-head">' +
          '<span class="l1-ava" aria-hidden="true">' + Art.svg('l1a-', { viewBox: '38 10 124 124' }) + '</span>' +
          '<div class="l1-id"><h2 id="l1-title">Luca</h2><p class="l1-role"><span class="l1-dot" aria-hidden="true"></span>Personal shopper</p><p class="l1-peekline" aria-hidden="true"></p></div>' +
          '<div class="l1-tools">' +
            '<button type="button" class="l1-ic l1-expand" data-l1="expand" title="Show the conversation" aria-label="Show the full conversation"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M5.5 12.5 10 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' +
            '<button type="button" class="l1-voice" aria-pressed="false" title="Luca speaks with his recorded voice when a line has one">' + ICON.voice + '<span>Voice</span></button>' +
            '<button type="button" class="l1-ic" data-l1="clear" title="Start over" aria-label="Clear conversation">' + ICON.clear + '</button>' +
            '<button type="button" class="l1-ic" data-l1="min" title="Minimize" aria-label="Minimize Luca">' + ICON.min + '</button>' +
            '<button type="button" class="l1-ic" data-l1="close" title="Close (Esc)" aria-label="Close chat">' + ICON.close + '</button>' +
          '</div>' +
        '</header>' +
        '<div class="l1-log" role="log" aria-live="off" aria-label="Conversation with Luca" tabindex="0"></div>' +
        '<div class="l1-chips" role="group" aria-label="Suggested questions"></div>' +
        '<form class="l1-form" autocomplete="off"><label class="l1-sr" for="l1-input">Ask Luca</label>' +
          '<textarea id="l1-input" rows="1" maxlength="600" placeholder="Ask or tell me what to do\u2026"></textarea>' +
          '<button type="button" class="l1-mic" aria-pressed="false" aria-label="Talk to Luca" title="Voice uses your browser\u2019s speech service.">' + ICON.mic + '</button>' +
          '<button type="submit" class="l1-send" aria-label="Send">' + ICON.send + '</button></form>' +
        '<p class="l1-foot">Research use only \u00b7 demo data \u00b7 Luca can make mistakes; check the lab report.</p>' +
      '</section>' +
      '<div class="l1-sr" aria-live="polite" aria-atomic="true" id="l1-live"></div>';
    D.body.appendChild(root);
    var $ = function (s) { return root.querySelector(s); };
    var charEl = $('.l1-char'), panel = $('.l1-panel'), log = $('.l1-log'), chipsEl = $('.l1-chips'),
      form = $('.l1-form'), input = $('#l1-input'), live = $('#l1-live'), bubble = $('.l1-bubble'), bubbleT = $('.l1-bubble-t'), bubbleG = $('.l1-bubble-g'), sayBtn = $('.l1-say'),
      hlEl = $('.l1-hl'), burstEl = $('.l1-burst'), voiceBtn = $('.l1-voice'), tailEl = $('.l1-tail'), micBtn = $('.l1-mic'),
      tabEl = $('.l1-tab'), peekLine = $('.l1-peekline'), tapFx = $('.l1-tapfx'),
      tourHead = $('.l1-tourhead'), tourK = $('.l1-tour-k'), tourN = $('.l1-tour-n'), tourTitle = $('.l1-tour-title'), tourProg = $('.l1-tour-prog i'),
      tourActs = $('.l1-tour-acts'), tourDo = $('[data-tour="doit"]'), hearEl = $('.l1-hear'), hearT = $('.l1-hear-t'), bChips = $('.l1-bchips'),
      menuEl = $('.l1-menu'), mTip = $('.l1-m-tipt'), mName = $('.l1-m-name'), mChips = $('.l1-m-chips'), mTours = $('.l1-m-tours'), mTourSec = $('.l1-m-toursec'),
      mTalk = $('.l1-m-talk'), mTalkS = $('.l1-m-talk-s'), mForm = $('.l1-m-form'), mIn = $('#l1-m-in');
    var actor = new Eng.Actor(charEl.querySelector('.l1-fig svg'), { scale: .47, reduced: RM });
    // the panel and menu avatars are still portraits (they blink with CSS)
    [$('.l1-ava svg'), $('.l1-m-ava svg')].forEach(function (s) { var a = Art.rig(s), P = Art.basePose(); P.face.mouth = 'smile'; a.render(P); });
    // the compact tab's head-and-shoulders is a second, tiny actor (blinks, talks, moods) ticked only while it shows
    var tabActor = new Eng.Actor(tabEl.querySelector('svg'), { scale: .2, reduced: RM });
    tabActor.mood('happy', 3);

    // ---- the visible area (visual viewport, in layout-viewport px): survives page overflow and the phone keyboard ----
    var VV = W.visualViewport, V = { l: 0, t: 0, w: innerWidth, h: innerHeight, r: innerWidth, b: innerHeight };
    function readView() {
      if (VV && VV.scale < 1.05 && VV.width > 0) V = { l: VV.offsetLeft, t: VV.offsetTop, w: Math.min(VV.width, innerWidth), h: Math.min(VV.height, innerHeight) };
      else V = { l: 0, t: 0, w: innerWidth, h: innerHeight };
      V.r = V.l + V.w; V.b = V.t + V.h;
      root.style.setProperty('--vl', V.l + 'px'); root.style.setProperty('--vr', Math.max(0, innerWidth - V.r) + 'px');
      root.style.setProperty('--vb', Math.max(0, innerHeight - V.b) + 'px'); root.style.setProperty('--vh', V.h + 'px'); root.style.setProperty('--vw', V.w + 'px');
      return V;
    }
    // ---- sizing ----
    var H = 150, Wd = 94, phone = false;
    function measure() {
      readView();
      var vw = V.w;
      phone = vw < 640;
      var base = vw >= 1100 ? 150 : vw >= 640 ? 132 : 92;
      if (state.min) base = phone ? 56 : 72;
      if (phone && state.open && !state.peek) base = 84;
      H = base; Wd = H * 200 / 320;
      charEl.style.width = Wd + 'px'; charEl.style.height = H + 'px';
      root.style.setProperty('--l1-w', Wd.toFixed(1) + 'px');
      actor.setScale(H / 320);
      root.classList.toggle('l1-phone', phone);
      root.classList.toggle('l1-min', state.min);
    }
    function isDark() { return !!(W.GreyPage && W.GreyPage.option === 'b'); }

    // ---- floor & zones ----
    // phones: the settled top edge of the sheet (its layout box, plus the fold when it peeks), not the edge mid-slide.
    var PEEK_H = 66;
    function sheetTop() {
      if (phone && panel.offsetParent && !panel.hidden) return panel.offsetTop + (state.peek ? Math.max(0, panel.offsetHeight - PEEK_H) - peekLift : 0);
      var r = panel.getBoundingClientRect(); return r.top;
    }
    function floorY() {
      if (phone && state.open && !panel.hidden) return Math.round(sheetTop()) + 1;
      return V.b - (phone ? 4 : 6);
    }
    function floorFn(x) { return floorY(x); }
    function switcherRect() {   // the option/Luca switcher pill (and its panel when open), inside its shadow root
      var s = D.getElementById('grey-switcher-host'); if (!s) return null;
      var sr = s.shadowRoot, pill = sr && sr.querySelector('.gsw'), r = (pill || s).getBoundingClientRect();
      if (!r.width) { r = s.getBoundingClientRect(); if (!r.width) return null; }
      var box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      var p = sr && sr.querySelector('.gsw-panel');
      if (p && !p.hidden) { var pr = p.getBoundingClientRect(); if (pr.width) { box.left = Math.min(box.left, pr.left); box.top = Math.min(box.top, pr.top); box.right = Math.max(box.right, pr.right); box.bottom = Math.max(box.bottom, pr.bottom); } }
      return box;
    }
    // his figure's box is wider than he is (room for a pointing arm): at the very edge a little of it may sit off screen
    function minX() { return V.l + Wd * .34 + 2; }
    function maxX() { return V.r - Wd * .34 - 2; }
    function zone() {   // where he idles and strolls (keeps clear of the switcher pill)
      var sw = switcherRect(), lo = Math.max(minX(), (sw ? sw.right : 200) + Wd * .8 + 24), hi = maxX() - 8;
      if (!phone) lo = Math.max(lo, V.l + V.w * .52);
      if (lo > hi) lo = hi;
      return [lo, hi];
    }
    function homeX() {
      if (state.open && !phone) return dock.right - 14 - Wd / 2;
      if (state.open && phone) return V.r - 16 - Wd / 2;
      if (state.min) return V.r - 12 - Wd / 2;
      return V.r - (phone ? 22 : 40) - Wd / 2;
    }

    // ---- no-go zones (FIX-ROUND C1): open drawers, menus, dialogs, action bars, toasts, the switcher ----
    // Pages mark them with [data-luca-avoid] and fire 'grey:layout'; visible aria-modal dialogs count too (fallback).
    function hit(a, b, m) { m = m || 0; return a.l < b.r + m && a.r > b.l - m && a.t < b.b + m && a.b > b.t - m; }
    function box(r, m) { m = m || 0; return { l: r.left - m, t: r.top - m, r: r.right + m, b: r.bottom + m }; }
    function shownRect(el) {
      if (!el || !el.isConnected || root.contains(el) || el.closest('[inert]')) return null;
      var r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8 || r.right <= V.l + 2 || r.left >= V.r - 2 || r.bottom <= V.t + 2 || r.top >= V.b - 2) return null;
      if (getComputedStyle(el).visibility === 'hidden') return null;
      for (var e = el; e && e.nodeType === 1 && e !== D.documentElement; e = e.parentElement) {
        var cs = getComputedStyle(e);
        if (cs.display === 'none' || +cs.opacity < .08) return null;
      }
      return r;
    }
    var avoidCache = null, avoidAt = 0;
    function avoidRects() {
      var now = performance.now();
      if (avoidCache && now - avoidAt < 140) return avoidCache;
      var out = [];
      // overlay: a drawer, menu, dialog or fixed bar (it stays put while the page scrolls); else an in-page action row
      var add = function (r, kind, el) { out.push({ l: r.left, t: r.top, r: r.right, b: r.bottom, kind: kind, el: el || null, overlay: kind !== 'avoid' || isFixed(el) }); };
      var marked = D.querySelectorAll('[data-luca-avoid]');
      for (var i = 0; i < marked.length; i++) {
        if (marked[i].id === 'grey-switcher-host') continue;   // the switcher marks itself too; switcherRect() measures its real pill/panel
        var r = shownRect(marked[i]); if (r) add(r, 'avoid', marked[i]);
      }
      var ms = D.querySelectorAll('[aria-modal="true"]');
      for (var j = 0; j < ms.length; j++) {
        var m = ms[j];
        if (m.closest('[data-luca-avoid],[aria-hidden="true"]') || m.querySelector('[data-luca-avoid]')) continue;
        var mr = shownRect(m); if (mr) add(mr, 'modal', m);
      }
      var sw = switcherRect(); if (sw) add(sw, 'switcher');
      avoidCache = out; avoidAt = now; return out;
    }
    function invalidateZones() { avoidCache = null; blockCache = null; contentCache = null; }
    function panelBox() { if (panel.hidden || !state.open) return null; var r = panel.getBoundingClientRect(); return r.width ? { l: r.left, t: r.top, r: r.right, b: r.bottom, kind: 'panel' } : null; }
    // where the open panel will sit once he steps out of the tab: it makes room for him beside it (the CSS gap grows
    // from 16px to 28px + his width, and dockPanel() reserves him a spot). Judging a spot against the tucked-away
    // panel made him pop out, push the panel over that spot, tuck away again, and repeat (a flicker every second).
    function panelBoxOut() {
      var pb = panelBox(); if (!pb || !state.compact) return pb;
      var sh = 28 + Wd - 16;
      return { l: pb.l - sh, t: pb.t, r: pb.r - sh, b: pb.b, kind: 'panel' };
    }
    function noGo(forBody) { var rs = avoidRects().slice(); if (forBody && !phone) { var pb = panelBoxOut(); if (pb) rs.push(pb); } return rs; }
    function bodyBox(x, feetY) { return { l: x - Wd * .4, r: x + Wd * .4, t: feetY - H * .95, b: feetY - 2 }; }
    function bodyClear(x, feetY, rs, m) { var b = bodyBox(x, feetY); rs = rs || noGo(true); for (var i = 0; i < rs.length; i++) if (hit(b, rs[i], m == null ? 6 : m)) return false; return true; }

    // ---- never park on a control, a link or a figure (chart dots and offer-row buttons included) ----
    // A cached list of every interactive element and figure in view; his parked body box must miss all of them. A whole
    // card that is one big link is "soft": he stands on it only when nothing else is free.
    var BLOCK_SEL = 'a[href],button,input:not([type="hidden"]),select,textarea,summary,[role="button"],[role="tab"],[role="switch"],[role="checkbox"],[role="radio"],' +
      '[role="link"],[role="option"],[role="menuitem"],[role="slider"],[tabindex]:not([tabindex="-1"]),[contenteditable="true"],[data-luca-figure],[data-act],svg,canvas,figure,video,iframe';
    var TIP_SEL = '[role="tooltip"],.maptip,.ob-globe-tip,.ob-heat__tip,[class*="tooltip"],[data-luca-tip]';
    var blockCache = null, blockAt = 0;
    function blockRects() {
      var now = performance.now();
      if (blockCache && now - blockAt < 260) return blockCache;
      var out = [], els = D.querySelectorAll(BLOCK_SEL), big = V.w * V.h * .45;
      for (var i = 0; i < els.length; i++) {
        var e = els[i];
        if (root.contains(e) || e.id === 'grey-switcher-host') continue;
        var r = e.getBoundingClientRect();
        if (r.width < 3 || r.height < 3 || r.bottom < V.t || r.top > V.b || r.right < V.l || r.left > V.r) continue;
        if (!shownSoon(e)) continue;   // a closed drawer's links, a faded-out layer: nothing the visitor can see or press
        var tag = e.tagName.toLowerCase(), marked = e.hasAttribute('data-luca-figure'), fig = tag === 'svg' || tag === 'canvas' || tag === 'figure' || tag === 'video' || tag === 'iframe' || marked;
        // unmarked art (a hero's background canvas, a decorative svg) is not a figure to keep clear of
        if (fig && !marked && (r.width * r.height > big || e.getAttribute('aria-hidden') === 'true' || getComputedStyle(e).pointerEvents === 'none')) continue;
        if (tag === 'svg') {   // a chart, not an icon or a decoration
          if (r.width < 64 || r.height < 40 || e.closest('a,button,[role="button"],[data-luca-figure]')) continue;
          if (e.querySelectorAll('circle,rect,path,line,polyline,polygon,text').length < 6) continue;
        }
        if (!fig && r.width * r.height > big) continue;   // a page region with a tabindex, not a control
        // every link counts, a whole-card link too: he never stands on a vendor card's name or its numbers
        out.push({ l: r.left, t: r.top, r: r.right, b: r.bottom, hard: true, cta: !fig && !!CTA && e.matches(CTA), fig: fig, el: e, link: tag === 'a' });
      }
      var tips = D.querySelectorAll(TIP_SEL);   // a page tooltip that is showing (the heat map's) counts as a figure
      for (var j = 0; j < tips.length; j++) { var tr = shownRect(tips[j]); if (tr) out.push({ l: tr.left, t: tr.top, r: tr.right, b: tr.bottom, hard: true, tip: true }); }
      blockCache = out; blockAt = now; return out;
    }
    function shown(e) {
      if (e.closest('[inert]')) return false;
      if (typeof e.checkVisibility === 'function') return e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
      return getComputedStyle(e).visibility !== 'hidden';
    }
    // shown, or about to be: a scroll-reveal block (opacity 0 with an opacity transition, still clickable) fades in a
    // moment after a page opens; he must not pick a spot on it just because it was still transparent when he looked.
    // (A closed drawer at opacity 0 does not count: it is pointer-events: none, inert or hidden.)
    function shownSoon(e) {
      if (shown(e)) return true;
      if (typeof e.checkVisibility !== 'function' || !e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true })) return false;
      for (var a = e; a && a.nodeType === 1 && a !== D.body; a = a.parentElement) {
        var cs = getComputedStyle(a);
        if (+cs.opacity < .08) return cs.pointerEvents !== 'none' && /opacity|all/.test(cs.transitionProperty) && parseFloat(cs.transitionDuration) > 0;
      }
      return false;
    }
    // ---- the page's content: what his parked body (and his speech card) must leave uncovered ----
    // Controls, links (a whole-card link too), figures and showing tooltips; every line of text (headings, data values,
    // table cells, copy); images; and boxes: cards, panels, pills and table rows (anything with its own background,
    // border or shadow that is not a full-bleed section). Empty gutters, section backgrounds and decorative art are free.
    // Each rect: {l, t, r, b, kind: 'ctl'|'fig'|'tip'|'text'|'img'|'box', el?, ledge?}. Cached briefly, viewport px.
    var contentCache = null, contentAt = 0, contentKey = '';
    function transparentColor(c) { return !c || c === 'transparent' || /^rgba\([^)]*,\s*0(?:\.0+)?\)$/.test(c); }
    function boxy(cs) {
      if (cs.boxShadow && cs.boxShadow !== 'none') return true;
      if (!transparentColor(cs.backgroundColor) || (cs.backgroundImage && cs.backgroundImage !== 'none')) return true;
      var sides = ['Top', 'Right', 'Bottom', 'Left'], n = 0;
      for (var i = 0; i < 4; i++) if (parseFloat(cs['border' + sides[i] + 'Width']) > .4 && cs['border' + sides[i] + 'Style'] !== 'none' && !transparentColor(cs['border' + sides[i] + 'Color'])) n++;
      return n >= 2 || (n === 1 && parseFloat(cs.borderBottomWidth) > .4);   // a framed card, or a row with a rule under it
    }
    function contentRects() {
      var now = performance.now(), key = Math.round(W.scrollX) + ',' + Math.round(W.scrollY) + ',' + Math.round(V.w) + ',' + Math.round(V.h) + ',' + (W.GreyPage && W.GreyPage.route);
      if (contentCache && now - contentAt < 420 && key === contentKey) return contentCache;
      var out = [], view = V.w * V.h, i, r, e;
      var inView = function (q) { return q.width > 1.5 && q.height > 1.5 && q.bottom > V.t && q.top < V.b && q.right > V.l && q.left < V.r; };
      blockRects().forEach(function (k) {
        // a hero backdrop (B's globe) is scenery he may stand in front of on a phone, like a card's empty corner; its
        // labels and its live panel are text and still count
        var back = phone && k.fig && k.el && /^(globe)$/.test(k.el.getAttribute('data-luca-figure') || '');
        out.push({ l: k.l, t: k.t, r: k.r, b: k.b, kind: k.tip ? 'tip' : back ? 'box' : k.fig ? 'fig' : 'ctl', el: k.el || null, ledge: !!(k.fig && k.el) && !back, link: !!k.link, back: back });
      });
      // boxes and images (one pass over the elements in view)
      var all = D.body ? D.body.getElementsByTagName('*') : [];
      for (i = 0; i < all.length; i++) {
        e = all[i];
        if (e === root || e.id === 'grey-switcher-host') continue;
        var tg = e.tagName;
        if (tg === 'SCRIPT' || tg === 'STYLE' || tg === 'NOSCRIPT' || tg === 'TEMPLATE' || tg === 'BR' || tg === 'svg' || tg === 'SVG') continue;
        if (e.namespaceURI && e.namespaceURI !== 'http://www.w3.org/1999/xhtml') continue;   // svg parts: the svg counts as a whole
        r = e.getBoundingClientRect();
        if (!inView(r)) continue;
        if (root.contains(e)) continue;
        var vis = (Math.min(r.right, V.r) - Math.max(r.left, V.l)) * (Math.min(r.bottom, V.b) - Math.max(r.top, V.t));
        var img = tg === 'IMG' || tg === 'PICTURE' || tg === 'VIDEO';
        var row = tg === 'TR' || e.getAttribute('role') === 'row';
        if (!img && !row && (r.width >= V.w - 16 || vis > view * .5)) continue;   // a section, a page column: not a card
        if (img && (vis > view * .45 || r.width < 12 || r.height < 12)) continue;
        // decorative art (alt="", aria-hidden, role=presentation) is scenery, not content
        if (img) { var ie = tg === 'PICTURE' ? e.querySelector('img') || e : e; if (ie.getAttribute('alt') === '' || ie.closest('[aria-hidden="true"]') || /^(presentation|none)$/.test(ie.getAttribute('role') || '')) continue; }
        var cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.display === 'contents') continue;
        if (!img && !row && !boxy(cs)) continue;
        if (!shownSoon(e)) continue;
        var fixed = cs.position === 'fixed' || cs.position === 'sticky';
        // a card made clickable by a stretched link (the name link's ::after covers the whole card) is a link
        var kind = img ? 'img' : 'box';
        if (!img && r.width > 80 && r.height > 50) {
          var cx = clamp(r.left + r.width * .5, V.l + 1, V.r - 1), cy = clamp(r.top + Math.min(r.height * .5, 60), V.t + 1, V.b - 1), th = topAt(cx, cy);
          var lk = th && th.closest ? th.closest('a[href],button,[role="button"]') : null;
          if (lk && lk !== e && e.contains(lk)) { var lr = lk.getBoundingClientRect(); if (!(cx >= lr.left && cx <= lr.right && cy >= lr.top && cy <= lr.bottom)) kind = 'ctl'; }
        }
        out.push({ l: r.left, t: r.top, r: r.right, b: r.bottom, kind: kind, el: e,
          // a ledge to stand on: a card or panel (a whole-card link too), never a button, a field or a pill
          ledge: !fixed && r.width >= Math.max(64, Wd * .9) && r.height >= 18 && cs.display !== 'inline' &&
            (!e.matches(BLOCK_SEL) || (tg === 'A' && r.width >= 120 && r.height >= 60)) });
      }
      // every line of text in view
      if (D.body && D.createTreeWalker) {
        var tw = D.createTreeWalker(D.body, 4, null), n, rg = D.createRange(), seen = typeof Map === 'function' ? new Map() : null;
        while ((n = tw.nextNode())) {
          var s = n.nodeValue; if (!s || !/\S/.test(s)) continue;
          var p = n.parentElement; if (!p || p === root) continue;
          var ok = seen ? seen.get(p) : undefined;
          if (ok === undefined) {
            var pt = p.tagName, pr = p.getBoundingClientRect();
            ok = pt !== 'SCRIPT' && pt !== 'STYLE' && pt !== 'NOSCRIPT' && pt !== 'TEMPLATE' && pt !== 'TEXTAREA' && pt !== 'OPTION' &&
              pr.bottom > V.t && pr.top < V.b && pr.right > V.l && pr.left < V.r && !root.contains(p) && shownSoon(p);
            if (seen) seen.set(p, ok);
          }
          if (!ok) continue;
          rg.selectNodeContents(n);
          var rs = rg.getClientRects();
          for (var j = 0; j < rs.length; j++) { r = rs[j]; if (r.width > 1.5 && inView(r)) out.push({ l: r.left, t: r.top, r: r.right, b: r.bottom, kind: 'text' }); }
        }
      }
      contentCache = out; contentAt = now; contentKey = key; return out;
    }
    // his parked body: the box the eye reads as "Luca" (shoulders, head, bag), from just over his feet to the top of his hair
    function restBox(x, feetY) { return { l: x - Wd * .3 - 3, r: x + Wd * .3 + 3, t: feetY - H * .95, b: feetY - 3 }; }
    // on a phone every pixel of width is cards: he may rest in front of a card's empty padding (a box with no text,
    // control, figure or image under his body), never in front of its words. On a desktop there are gutters and ledges.
    function softBox(k) { return phone && k.kind === 'box'; }
    function restHits(x, feetY, list) {
      var b = restBox(x, feetY), n = 0; list = list || contentRects();
      for (var i = 0; i < list.length; i++) { var k = list[i]; if (softBox(k)) continue; if (k.l < b.r && k.r > b.l && k.t < b.b && k.b > b.t) n++; }
      return n;
    }
    function restClear(x, feetY) {
      var b = restBox(x, feetY), rs = state.peek ? avoidRects() : noGo(true);
      for (var i = 0; i < rs.length; i++) if (hit(b, rs[i], 6)) return false;
      return true;
    }
    function restMinX() { return V.l + Wd * .34 + 2; }
    function restMaxX() { return V.r - Wd * .34 - 2; }
    // feet x in [lo, hi] (at feet y) where his body misses every blocker: interval arithmetic, no sampling
    function freeSpans(lo, hi, y, blockers) {
      var t = y - H * .95, b = y - 3, hw = Wd * .3 + 3, spans = lo <= hi ? [[lo, hi]] : [];
      for (var i = 0; i < blockers.length && spans.length; i++) {
        var k = blockers[i]; if (k.b <= t || k.t >= b) continue;
        var cl = k.l - hw, cr = k.r + hw, next = [];
        for (var j = 0; j < spans.length; j++) {
          var s = spans[j];
          if (cr <= s[0] || cl >= s[1]) { next.push(s); continue; }
          if (cl > s[0]) next.push([s[0], cl]);
          if (cr < s[1]) next.push([cr, s[1]]);
        }
        spans = next;
      }
      return spans;
    }
    // the best resting spot near `want` {x, y}: the floor, or the top edge of a card or box with headroom for him.
    // o.avoid: extra rects to keep clear (the thing he is showing); o.vy: how much height difference counts;
    // o.ledgePen: the cost of a perch over the floor; o.ledges === false: the floor only; o.exclude: ledges to skip.
    // Returns {x, y, ledge: el|null} or null when nowhere in view is clear.
    function findRest(want, o) {
      o = o || {};
      var cs = contentRects(), hb = headerBottom(), fy = floorY(), lo = restMinX(), hi = restMaxX();
      var blockers = cs.slice();
      noGo(true).forEach(function (z) { blockers.push({ l: z.l - 6, t: z.t - 6, r: z.r + 6, b: z.b + 6 }); });
      blockers.push({ l: V.l - 10, r: V.r + 10, t: V.t - 4000, b: Math.max(V.t, hb) + 4 });   // never up into the header
      if (o.avoid) blockers = blockers.concat(o.avoid);
      var wx = want && isFinite(want.x) ? want.x : actor.x, wy = want && isFinite(want.y) ? want.y : fy, vy = o.vy != null ? o.vy : .35;
      var cands = [];
      function consider(spans, y, ledge, pen) {
        for (var i = 0; i < spans.length; i++) {
          var s = spans[i], x = clamp(wx, s[0], s[1]);
          // well inside a wide free span rather than squeezed against what bounds it
          if (s[1] - s[0] > 24) x = clamp(x, s[0] + 6, s[1] - 6);
          cands.push({ x: x, y: y, ledge: ledge, s: Math.abs(x - wx) + Math.abs(y - wy) * vy + pen });
        }
      }
      if (!(phone && state.open && !state.peek)) consider(freeSpans(lo, hi, fy, blockers), fy, null, 0);
      if (o.ledges !== false) {
        var top = Math.max(V.t, hb) + 6;
        for (var i = 0; i < cs.length; i++) {
          var k = cs[i];
          if (!k.ledge || (o.exclude && o.exclude.indexOf(k.el) >= 0)) continue;
          var y = k.t;
          if (y - H * .95 < top || y > fy - H * .32 || y < V.t) continue;
          var l = Math.max(lo, k.l + Wd * .22), r = Math.min(hi, k.r - Wd * .22);
          if (r - l < 1) continue;
          consider(freeSpans(l, r, y, blockers), y, k.el, o.ledgePen != null ? o.ledgePen : 140);
        }
      }
      if (o.all) return pickRest(cands, 10);
      var q = pickRest(cands);
      if (q || !phone || o.strict) return q;
      // a phone with no clear floor or ledge in view: in front of a card's empty padding (see softBox), never its words
      var hard = blockers.filter(function (k) { return !softBox(k); });
      cands = [];
      if (!(state.open && !state.peek)) {
        var sp = freeSpans(lo, hi, fy, hard);
        for (var j = 0; j < sp.length; j++) {
          var s = sp[j], x = clamp(wx, s[0], s[1]); if (s[1] - s[0] > 24) x = clamp(x, s[0] + 6, s[1] - 6);
          cands.push({ x: x, y: fy, ledge: null, soft: true, s: Math.abs(x - wx) + 60 });
        }
      }
      return pickRest(cands);
    }
    // no clear spot in view, but he is on an errand (showing a control in a tour, presenting a row): the spot where his
    // body covers the least, by what it covers (a card's empty padding < an image < text < a figure < a control), on
    // the floor or a card's top edge, never in a no-go zone and never on the thing he is showing
    var SOFT_W = { ctl: 12, fig: 9, tip: 30, text: 5, img: 3, box: .25 };
    function findRestSoft(want, o) {
      o = o || {};
      var cs = contentRects(), hb = headerBottom(), fy = floorY(), lo = restMinX(), hi = restMaxX();
      var hard = noGo(true).map(function (z) { return { l: z.l - 6, t: z.t - 6, r: z.r + 6, b: z.b + 6 }; }).concat(o.avoid || []);
      var wx = want && isFinite(want.x) ? want.x : actor.x, wy = want && isFinite(want.y) ? want.y : fy;
      function cost(x, y) {
        var b = restBox(x, y), a = (b.r - b.l) * (b.b - b.t), c = 0;
        if (b.t < Math.max(V.t, hb) + 4) return 1e9;
        for (var i = 0; i < hard.length; i++) if (hit(b, hard[i], 0)) return 1e9;
        for (var j = 0; j < cs.length; j++) {
          var k = cs[j], ox = Math.min(b.r, k.r) - Math.max(b.l, k.l), oy = Math.min(b.b, k.b) - Math.max(b.t, k.t);
          if (ox > 0 && oy > 0) c += (SOFT_W[k.kind] || 1) * (ox * oy) / a;
        }
        return c;
      }
      var best = null, bc = 1e9;
      for (var x = lo; x <= hi + 5.9; x += 8) {
        var xx = Math.min(x, hi), c = cost(xx, fy);
        if (c >= 1e9) continue;
        c = c * 60 + Math.abs(xx - wx) * .25 + Math.abs(fy - wy) * .1;
        if (c < bc) { bc = c; best = { x: xx, y: fy, ledge: null, soft: true }; }
      }
      for (var i = 0; i < cs.length; i++) {
        var k = cs[i]; if (!k.ledge || isFixed(k.el)) continue;
        var y = k.t; if (y - H * .95 < Math.max(V.t, hb) + 6 || y > fy - H * .32) continue;
        for (var x2 = Math.max(lo, k.l + Wd * .22); x2 <= Math.min(hi, k.r - Wd * .22); x2 += 12) {
          var c2 = cost(x2, y); if (c2 >= 1e9) continue;
          c2 = c2 * 60 + Math.abs(x2 - wx) * .25 + Math.abs(y - wy) * .1 + 40;
          if (c2 < bc) { var t = topAt(x2, y + 3); if (t && (t === k.el || k.el.contains(t) || t.contains(k.el))) { bc = c2; best = { x: x2, y: y, ledge: k.el, soft: true }; } }
        }
      }
      return best;
    }
    function pickRest(cands, many) {
      cands.sort(function (a, b) { return a.s - b.s; });
      // the ledge's top edge must really be there to stand on (not under another card, not pinned to the screen)
      var out = [];
      for (var c = 0; c < cands.length && c < (many ? 40 : 14); c++) {
        var q = cands[c], ok = !q.ledge;
        if (q.ledge && !isFixed(q.ledge)) { var t = topAt(q.x, q.y + 3); ok = !!(t && (t === q.ledge || q.ledge.contains(t) || t.contains(q.ledge))); }
        if (!ok) continue;
        if (!many) return q;
        out.push(q); if (out.length >= many) break;
      }
      return many ? out : null;
    }
    // a line to say and no clear spot for his card where he stands: he steps to a nearby resting spot where it fits
    // (desktop, idle, nothing else going on), and says it there. Tried once per line.
    var roomFor = null;
    function makeRoom() {
      if (phone || RM || state.open || state.compact || state.menu || state.tour || state.busy || state.busyActions || state.drag || state.hang || dirBusy() || tourActive()) return false;
      var p = state.pending; if (!p || roomFor === p) return false;
      roomFor = p;
      var list = findRest({ x: actor.x, y: state.perch ? actor.y : floorY() }, { all: true, ledgePen: 90 });
      var x0 = actor.x, y0 = actor.y, found = null;
      try {
        for (var i = 0; i < list.length && !found; i++) {
          var q = list[i]; if (Math.abs(q.x - x0) > V.w * .55) continue;
          actor.x = q.x; actor.y = q.y;
          if (chooseSlot(null, false, pendSize)) found = q;
        }
      } finally { actor.x = x0; actor.y = y0; }
      if (!found || (Math.abs(found.x - x0) < 4 && Math.abs(found.y - y0) < 4)) return false;
      restTo(found);
      return true;
    }
    function parkBox(x, feetY) { return { l: x - Wd * .3, r: x + Wd * .3, t: feetY - H * .93, b: feetY - 3 }; }
    function blockCost(b, list) {
      list = list || blockRects(); var c = 0;
      for (var i = 0; i < list.length; i++) { var k = list[i]; if (k.l < b.r && k.r > b.l && k.t < b.b && k.b > b.t) c += k.hard ? 100 : 1; }
      return c;
    }
    // >= 100: his parked body would cover page content there (a control, a link, a figure, text, an image, a card)
    function costAt(x, feetY) { return restHits(x, feetY) * 100; }
    // nearest floor spot clear of no-go zones and of all page content (null: none left)
    // transit: a spot he only passes through on his way up (a hop or a leap follows), so what is under it doesn't matter
    function freeFloorX(want, rs, extra, transit) {
      rs = rs || noGo(true);
      if (extra) rs = rs.concat(extra);
      var list = contentRects(), lo = transit ? minX() : restMinX(), hi = transit ? maxX() : restMaxX(), best = null, bestS = 1e18, fy = floorY();
      for (var x = lo; x <= hi + 5.9; x += 6) {
        var xx = Math.min(x, hi);
        if (!bodyClear(xx, fy, rs, 8)) continue;
        var c = transit ? 0 : restHits(xx, fy, list) * 100; if (c >= 100) continue;
        var s = c * 500 + Math.abs(xx - want);
        if (s < bestS) { bestS = s; best = xx; }
      }
      return best;
    }
    function inOverlay(rs) {   // his body (where he stands now) is inside an open drawer, dialog or fixed bar
      var b = bodyBox(actor.x, floorY()); rs = rs || avoidRects();
      for (var i = 0; i < rs.length; i++) if (rs[i].overlay && rs[i].kind !== 'switcher' && rs[i].kind !== 'panel' && hit(b, rs[i], 0)) return true;
      return false;
    }
    function pathBlocked(x0, x1, rs) {
      var n = Math.ceil(Math.abs(x1 - x0) / 18);
      for (var i = 1; i < n; i++) { var x = x0 + (x1 - x0) * i / n; if (!bodyClear(x, floorY(), rs)) return true; }
      return false;
    }
    // the open panel docks left of a right-hand drawer and above a bottom action bar (desktop)
    var dock = { right: innerWidth, bottom: innerHeight, top: 0, cramped: false };
    function dockPanel() {
      var right = V.r, bottom = V.b, top = V.t, cramped = false;
      if (state.open && !phone) {
        var rs = avoidRects(), lucaW = state.compact || state.away ? 0 : 28 + Wd;
        rs.forEach(function (r) { if (r.kind !== 'switcher' && r.b - r.t > V.h * .42 && r.r > V.l + V.w * .5) right = Math.min(right, r.l - 10); });
        var left = right - lucaW - Math.min(416, V.w - 56 - Wd) - 16;
        rs.forEach(function (r) { if ((r.overlay || state.peek) && r.b > V.b - 150 && r.t > V.t + V.h * .4 && r.r > left && r.l < right) bottom = Math.min(bottom, r.t - 6); });
        // C1: an in-page action row (checkout's Place demo order, a form's Continue, a sticky summary's buttons) under the
        // open panel: the panel shortens to sit above it or below it, whichever leaves it taller. It never covers the
        // action, and it never jumps sideways over the form the visitor is filling in.
        if (!state.peek) {
          var pw = Math.min(416, V.w - 56 - Wd), ph = clamp(panel.offsetHeight || 420, 260, Math.min(640, V.h - 48));
          rs.forEach(function (r) {
            if (r.kind !== 'avoid' || r.b - r.t > V.h * .42) return;   // (a sticky column's action row counts; drawers are tall)
            var pr = right - lucaW, pl = pr - pw, pb = bottom - 18, pt = Math.max(top + 30, pb - ph);
            if (!(r.l < pr + 6 && r.r > pl - 6 && r.t < pb + 6 && r.b > pt - 6)) return;
            var up = r.t - 6 - 18 - (top + 30), down = bottom - 18 - (r.b + 6);
            if (up >= down && up >= 240) bottom = Math.min(bottom, r.t - 6);
            else if (down >= 240) top = Math.max(top, r.b + 6 - 30);
          });
        }
        cramped = right - V.l - lucaW < 320 || bottom - top < 260;
        if (cramped) { right = V.r; bottom = V.b; top = V.t; }
        // the folded strip is small: it goes where it covers the least (never a control, a bid's total, Accept or
        // Decline, a heading), nearest its home corner; it stays put while its spot is still about as good
        if (state.peek && !cramped) { var pk = peekDock(right, bottom, lucaW, rs); right = pk.right; bottom = pk.bottom; }
      }
      // phones: the folded strip floats just above the option switcher's pill instead of covering it, so the visitor can
      // switch Luca (or the option) without closing the chat first
      var lift = 0;
      if (phone && state.open && state.peek) {
        var sw = null; avoidRects().forEach(function (r) { if (r.kind === 'switcher') sw = r; });
        if (sw && sw.b > V.b - 90 && sw.t > V.b - 140 && sw.r - sw.l < V.w * .8) lift = Math.round(V.b - sw.t + 8);
      }
      if (lift !== peekLift) { peekLift = lift; root.style.setProperty('--l1-lift', lift + 'px'); root.classList.toggle('l1-lifted', lift > 0); }
      var changed = Math.abs(right - dock.right) > 1 || Math.abs(bottom - dock.bottom) > 1 || Math.abs(top - dock.top) > 1 || cramped !== dock.cramped;
      dock.right = right; dock.bottom = bottom; dock.top = top; dock.cramped = cramped;
      root.style.setProperty('--l1-dock-r', Math.max(0, V.r - right).toFixed(0) + 'px');
      root.style.setProperty('--l1-dock-b', Math.max(0, V.b - bottom).toFixed(0) + 'px');
      root.style.setProperty('--l1-dock-t', Math.max(0, top - V.t).toFixed(0) + 'px');
      return changed;
    }
    var peekAt = null, peekLift = 0;
    function peekDock(right0, bottom0, lucaW, rs) {
      var w = Math.min(340, V.w - 28 - lucaW), h = Math.max(panel.classList.contains('is-saying') ? panel.offsetHeight : 0, 78);
      var hb = headerBottom(), me = box({ left: actor.x - Wd * .45, right: actor.x + Wd * .45, top: actor.y - H, bottom: actor.y }, 8);
      var bub = !bubble.hidden && slot ? (function () { var r = bubble.getBoundingClientRect(); return r.width ? box(r, 4) : null; })() : null;
      function cost(dx, dy) {
        var r = right0 - lucaW - dx, b = bottom0 - 18 - dy, bx = { l: r - w, r: r, t: b - h, b: b };
        if (bx.l < V.l + 12 || bx.t < Math.max(V.t, hb) + 8) return 1e9;
        for (var i = 0; i < rs.length; i++) if (hit(bx, rs[i], 6)) return 1e9;
        if (!state.compact && !state.away && hit(bx, me, 0)) return 1e9;
        return coverCost(bx) + (bub && hit(bx, bub, 0) ? 50 : 0) + dx * .006 + dy * .004;
      }
      var key = contentKey + '|' + Math.round(right0) + ',' + Math.round(bottom0) + ',' + h + '|' + Math.floor(performance.now() / 1500);
      if (peekAt && peekAt.key === key) return { right: right0 - peekAt.dx, bottom: bottom0 - peekAt.dy };
      var best = { dx: 0, dy: 0, c: cost(0, 0) };
      for (var dx = 0; dx <= V.w; dx += 60) for (var dy = 0; dy <= V.h; dy += 24) {
        var c = cost(dx, dy); if (c < best.c - .01) best = { dx: dx, dy: dy, c: c };
      }
      // stay where it is unless the new spot is clearly better (bids landing reflow the rows a little)
      if (peekAt) { var cur = cost(peekAt.dx, peekAt.dy); if (cur < 1e9 && cur <= best.c + 1.5) best = { dx: peekAt.dx, dy: peekAt.dy, c: cur }; }
      if (best.c >= 1e9) best = { dx: 0, dy: 0 };
      peekAt = { key: key, dx: best.dx, dy: best.dy };
      return { right: right0 - best.dx, bottom: bottom0 - best.dy };
    }
    // the sticky header's bottom edge (nothing perches under it)
    var hbCache = 0, hbAt = 0;
    function headerBottom() {
      var now = performance.now(); if (now - hbAt < 400) return hbCache;
      hbAt = now; hbCache = V.t;
      // a thin notice bar can sit above the pinned header: look just under the top edge and again a little lower
      var xs = [V.l + V.w * .5, V.l + 30, V.r - 30, V.l + V.w * .5, V.l + 30], ys = [3, 3, 3, 44, 44];
      for (var i = 0; i < xs.length; i++) {
        var els = D.elementsFromPoint ? D.elementsFromPoint(xs[i], V.t + ys[i]) : [];
        for (var k = 0; k < els.length; k++) {
          var e = els[k]; if (root.contains(e) || e === D.body || e === D.documentElement) continue;
          for (var p = e; p && p !== D.body; p = p.parentElement) {
            var cs = getComputedStyle(p);
            if (cs.position === 'fixed' || cs.position === 'sticky') { var r = p.getBoundingClientRect(); if (r.top <= V.t + Math.min(ys[i] + 1, 48) && r.height < V.h * .3 && r.width >= V.w * .6) hbCache = Math.max(hbCache, r.bottom); break; }
          }
          break;
        }
      }
      return hbCache;
    }

    // ---- placement ----
    var lastPlace = '';
    function place() {
      var tx = actor.x - Wd / 2, ty = actor.y - H * 313 / 320;
      var v = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0)';
      if (v !== lastPlace) { lastPlace = v; charEl.style.transform = v; }
      placeBubble(); placeTail(); if (state.menu) placeMenu();
    }
    function headTop() { return actor.y - H * 300 / 320; }

    // ---- main loop ----
    var lastT = performance.now(), running = true;
    function loop(now) {
      if (!running) return;
      var dt = Math.min(.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
      if (!state.gated) {
        lifeTick(dt);
        if (actor.mode !== 'idle' && actor.mode !== 'walk' && actor.mode !== 'settle') movedAt = now;
        actor.tick(dt);
        if (state.compact && !tabEl.hidden) tabActor.tick(dt);
        trackPerch();
        trackHang(dt);
        reconcileFloor();
        place();
        trackHighlight();
      }
      requestAnimationFrame(loop);
    }
    D.addEventListener('visibilitychange', function () { if (!D.hidden) lastT = performance.now(); });

    // ---- perch tracking: stay on the card while the page scrolls; hop off when it leaves ----
    function trackPerch() {
      var p = state.perch;
      if (!p || actor.mode === 'carried') return;
      var walking = actor.mode === 'walk' || actor.mode === 'settle';   // strolling along the ledge
      if (!walking && actor.mode !== 'idle' && actor.mode !== 'land') return;
      var el = p.el, r = el.isConnected ? el.getBoundingClientRect() : null;
      // the same body box and margin findRest() chose the spot with (else he hopped up, dropped, and hopped up again);
      // his own folded strip is not a reason to jump down: it moves off him instead (peekDock)
      var ok = r && r.width > 0 && r.top > Math.max(H * .8, headerBottom() + H * .7) && r.top < floorY() - 24 && r.right > V.l && r.left < V.r && restClear(actor.x, r.top);
      if (!ok) { perchLog.push([Math.round(performance.now()), 'drop', r ? Math.round(r.top) : null, Math.round(actor.x)]); if (perchLog.length > 12) perchLog.shift(); dismount(); return; }
      if (walking) { p.offX = actor.x - r.left; actor.y = r.top; return; }
      actor.x = clamp(r.left + p.offX, Math.max(minX(), r.left + 8), Math.min(maxX(), r.right - 8)); actor.y = r.top;
    }
    var perchLog = [];
    function dismount() {
      var p = state.perch; state.perch = null;
      if (!p) return Promise.resolve();
      if (RM || !bodyClear(actor.x, floorY())) {   // never drop into a drawer or onto an action bar
        var sp = findRest({ x: actor.x, y: floorY() }, { exclude: [p.el] });
        if (!sp) { var fx = freeFloorX(actor.x, null, null, true); if (fx == null) { setCompact(true); return Promise.resolve(); } sp = { x: fx, y: floorY() }; }
        return jumpTo(sp);
      }
      actor.carryVy = -260 * (H / 150); actor.carryVx = 0;
      return actor.fall(floorFn, { lo: minX(), hi: maxX() }).then(function () { actor.carryVy = 0; });
    }
    // hanging from the header: follows its edge (it can slide away on scroll), shimmies hand over hand, lets go
    var HANG_K = 309 / 320;
    function hangY(bar) { var b = bar.getBoundingClientRect(); return b.bottom + HANG_K * H - 1; }
    function trackHang(dt) {
      var h = state.hang; if (!h) return;
      if (actor.mode !== 'hang') { if (actor.mode !== 'leap') { state.hang = null; if (h.res) h.res(false); } return; }
      var b = h.bar.isConnected ? h.bar.getBoundingClientRect() : null;
      if (!b || b.height < 4 || b.bottom < V.t + 8 || getComputedStyle(h.bar).visibility === 'hidden') { letGo(); return; }
      actor.y = b.bottom + HANG_K * H - 1;
      if (h.toX != null) {
        var d = h.toX - actor.x, step = 320 * (H / 150) * dt;
        if (Math.abs(d) <= step) { actor.x = h.toX; h.toX = null; var r = h.res; h.res = null; if (r) r(true); }
        else { actor.x += (d > 0 ? 1 : -1) * step; actor.hangSwing.v += (d > 0 ? -1 : 1) * 40 * dt; }
      }
    }
    function shimmy(x) {
      var h = state.hang; if (!h) return Promise.resolve(false);
      if (RM) { actor.x = x; return Promise.resolve(true); }
      return new Promise(function (res) { if (h.res) h.res(false); h.toX = x; h.res = res; });
    }
    function letGo() {
      var h = state.hang; state.hang = null;
      if (h && h.res) h.res(false);
      actor.hangReachT = actor.hangReachXT = 0;
      if (actor.mode !== 'hang') return Promise.resolve();
      if (RM) { actor.mode = 'idle'; var fx = freeFloorX(actor.x); return fadeMove(fx == null ? actor.x : fx, floorY()); }
      return actor.release(floorFn, { lo: minX(), hi: maxX() });
    }
    // floor moved (phone sheet opened/closed, resize): climb up or drop down
    var floorBusy = false, movedAt = 0;
    function reconcileFloor() {
      if (state.perch || state.hang || state.drag || floorBusy || actor.mode !== 'idle' || state.busyActions) return;
      // a hop or a leap that has just landed on a card's top edge: the errand marks the perch a moment later (its
      // promise settles after this frame). Without this wait he dropped to the floor and snapped back up.
      if (performance.now() - movedAt < 250) return;
      var f = floorY(), dy = f - actor.y;
      if (Math.abs(dy) < 2) { actor.y = f; return; }
      floorBusy = true;
      var done = function () { floorBusy = false; };
      if (RM) { fadeMove(actor.x, f).then(done); return; }
      if (dy > 0) { actor.carryVy = 0; actor.fall(floorFn, { lo: minX(), hi: maxX() }).then(done); }
      else actor.hopTo(actor.x, function () { return floorY(); }).then(done);
    }

    // ---- reduced motion: fade between spots ----
    function fadeMove(x, y) {
      charEl.classList.add('l1-fade');
      return wait(200).then(function () {
        if (actor.mode === 'walk' || actor.mode === 'settle') actor.cancel();
        actor.x = x; actor.y = typeof y === 'function' ? y() : y; place(); charEl.classList.remove('l1-fade'); return wait(200);
      });
    }
    function airborne() { return actor.mode === 'fall' || actor.mode === 'hop' || actor.mode === 'land' || actor.mode === 'leap'; }
    async function grounded() {
      var t0 = performance.now();
      while ((airborne() || floorBusy) && performance.now() - t0 < 2200) await wait(40);
    }
    async function walk(x, o) {
      o = o || {};
      if (state.compact || state.away || state.gated) return false;
      x = clamp(x, minX(), maxX());
      // never park in a no-go zone (or, for a resting spot, on a control): take the nearest free spot, or tuck away
      var rs = noGo(true);
      if (!bodyClear(x, floorY(), rs) || (o.park && costAt(x, floorY()) >= 100)) {
        var fx = freeFloorX(x, rs, null, o.transit);
        if (fx == null) { setCompact(true); return false; }
        x = fx;
      }
      if (RM) { await fadeMove(x, floorY()); actor.face(o.faceEnd); return true; }
      await grounded();
      if (actor.mode === 'carried' || actor.mode === 'hang') return false;
      // the way there crosses a drawer, the open panel or an action bar: slip across instead of walking over it
      if (!state.perch && (!bodyClear(actor.x, floorY(), rs) || pathBlocked(actor.x, x, rs))) {
        await fadeMove(x, floorY()); actor.face(o.faceEnd === false ? 0 : o.faceEnd); return true;
      }
      // never walk on thin air: drop to the floor first
      if (!state.perch && floorY() - actor.y > 3) { actor.carryVy = 0; actor.carryVx = 0; await actor.fall(floorFn); await grounded(); }
      return actor.walkTo(x, o);
    }
    // an errand is brisker than a stroll: about a second and a half for most trips, never a sprint
    function travelSpeed(x) { var d = Math.abs(x - actor.x); return d > 60 ? clamp(d / 1.5, 120, 540) * Math.sqrt(H / 150) : undefined; }

    // a page modal (age gate, drawer, search) is up: don't chatter or wander over it
    function foreignModal() {
      var ms = D.querySelectorAll('[aria-modal="true"]');
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (root.contains(m) || m.inert || m.closest('[inert],[aria-hidden="true"]')) continue;
        var r = m.getBoundingClientRect();
        if (r.width < 40 || r.height < 40 || r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight) continue;
        var cs = getComputedStyle(m);
        if (cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > .05) return m;
      }
      return null;
    }
    function tourActive() { try { return !!(W.LucaTours && W.LucaTours.active); } catch (e) { return false; } }
    function dirBusy() {
      try { var Dr = W.LucaDirector; if (Dr && Dr.state && Dr.state.busy) return true; return !!(W.LucaAgent && W.LucaAgent.busy); } catch (e) { return false; }
    }

    // ---- idle life ----
    var nextFidget = performance.now() / 1000 + rnd(6, 10), nextStroll = performance.now() / 1000 + rnd(16, 26), nextBlockCheck = 0, blockedSince = 0, scrollWalkAt = 0,
      nextLayoutCheck = 0, nextBubbleCheck = 0, lastScrollAt = 0;
    function lifeTick() {
      var now = performance.now() / 1000;
      if (state.drag) return;
      if (now > nextLayoutCheck) { nextLayoutCheck = now + .6; checkLayout(); }
      if (now > nextBubbleCheck && !bubble.hidden) { nextBubbleCheck = now + .45; layoutBubble(); }
      if (state.pending && now > nextBubbleCheck) { nextBubbleCheck = now + .45; flushPending(); }
      var idle = actor.mode === 'idle' && !state.busyActions && !actor.gest;
      // eyes follow the cursor
      if (state.mx >= 0 && now - state.lastPointer < 2.5 && state.listen === 'idle') { actor.lookAt(state.mx, state.my, .4); if (state.compact) tabActor.lookAt(state.mx, state.my, .4); }
      if (state.compact || state.away) return;
      if (actor.mode === 'idle' && !state.busyActions && now > nextBlockCheck) { nextBlockCheck = now + .5; checkBlocking(now); }   // also under reduced motion (he fades aside)
      if (!idle || RM || D.hidden || state.menu || state.listen !== 'idle' || state.tour || dirBusy()) return;
      if (now > nextFidget && !talking) {
        nextFidget = now + rnd(7, 13);
        var f = ['checkBag', 'adjustCuff', 'lookAround', 'tapFoot', 'checkBag', 'lookAround', 'stretch'][Math.floor(Math.random() * 7)];
        if (f === 'stretch' && Math.random() < .5) f = 'tapFoot';
        actor.gesture(f);
      }
      if (now > nextStroll && !state.open && !state.hang && !state.min && !talking) {
        nextStroll = now + rnd(20, 34);
        if (foreignModal()) return;
        var z = zone(), x = rnd(z[0], z[1]), fy = floorY(), tries = 0;
        while (tries++ < 10 && (!bodyClear(x, fy) || costAt(x, fy) > 0)) x = rnd(z[0], z[1]);
        if (Math.abs(x - actor.x) > 60 && bodyClear(x, fy) && costAt(x, fy) === 0 && !pathBlocked(actor.x, x, noGo(true))) {
          var stok = ++motionToken; unperch().then(function () { if (mine(stok)) walk(x, { leisure: true, faceEnd: 0 }); });
        }
      }
    }
    // standing on a control, a link or a figure (the page scrolled under him, or a card grew): step aside once it settles
    var errandAt = 0, workedAt = -1e9;   // last step onto a busy floor for an errand (goFloor's fallback); last body call
    function checkBlocking(now) {
      if (state.hang || state.menu || state.busyActions || state.drag || tourActive() || (phone && state.open && !state.peek)) { blockedSince = 0; return; }
      // mid-plan (between a travel and its tap or hover) or still saying his line about it: he is presenting, not parked.
      // goHome() moves him (or tucks him away) once the errand is over.
      var tnow = performance.now();
      if (dirBusy() || state.busy || tnow - errandAt < 2500) { blockedSince = 0; return; }
      // still saying his line about the errand he just ran: he may step aside, but he does not vanish mid-sentence
      var holdOut = talking && tnow - workedAt < 12000;
      var y = state.perch ? actor.y : floorY(), here = costAt(actor.x, y);
      if (!here) { blockedSince = 0; return; }
      if (now - lastScrollAt < .35) return;   // the visitor is scrolling: wait until the page stops moving
      if (!blockedSince) { blockedSince = now; return; }
      if (now - blockedSince < .7) return;
      blockedSince = 0;
      var spot = findRest({ x: actor.x, y: y });
      if (!spot) {
        // still talking about it: he stays in sight over plain text, but never over a control or a figure (a phone's
        // heat map, its country list): then he tucks into his tab and the line goes on from there
        if (!holdOut || hardUnder(actor.x, y)) setCompact(true);
        return;
      }
      restTo(spot);
    }
    function hardUnder(x, feetY) {
      var b = restBox(x, feetY), list = contentRects();
      for (var i = 0; i < list.length; i++) { var k = list[i]; if ((k.kind === 'ctl' || k.kind === 'fig') && hit(b, k, 0)) return true; }
      return false;
    }
    // walk, hop or climb to a resting spot (from findRest), then turn to the visitor
    function restTo(spot, o) { var tok = ++motionToken; clearTimeout(returnTimer); return goRest(spot, tok, o); }
    async function goRest(spot, tok, o) {
      o = o || {};
      if (!spot) return false;
      if (spot.ledge) {
        var ok = await goPerch({ el: spot.ledge, x: spot.x, top: spot.y }, o.face || spot.ledge, { why: 'rest' }, tok);
        if (mine(tok) && !o.face) { actor.face(0); actor.look = null; }
        return ok;
      }
      await unperch(); if (!mine(tok)) return false;
      if (Math.abs(actor.x - spot.x) > 3) await walk(spot.x, { faceEnd: o.face ? false : 0, speed: o.speed });
      if (mine(tok) && o.face) { var c = centerOf(o.face); faceTo(c.x); actor.lookAt(c.x, c.y, 2.6); }
      return mine(tok);
    }

    // ---- layout: keep him, his bubble and his panel off every no-go zone (runs on grey:layout, resize, scroll, ~600ms) ----
    var layoutTimer = 0;
    function layoutSoon(ms) {
      clearTimeout(layoutTimer);
      layoutTimer = setTimeout(function () { invalidateZones(); checkLayout(); layoutBubble(); }, ms || 0);
    }
    function onLayoutEvent() {   // a drawer/menu/bar opened or closed: check now and again once its transition settles
      invalidateZones(); checkLayout(); layoutBubble();
      setTimeout(function () { invalidateZones(); checkLayout(); layoutBubble(); }, 140);
      layoutSoon(420);
    }
    var surfaceOk = 0;
    function checkLayout() {
      if (state.gated) return;
      readView();
      var rs = avoidRects(), blocking = rs.filter(function (r) { return r.kind !== 'switcher'; });
      // a page dialog fills the screen: step away entirely until it closes
      var full = blocking.some(function (r) { return (r.r - r.l) * (r.b - r.t) > V.w * V.h * .9; });
      setAway(full);
      if (full) return;
      if (dockPanel() && state.open) measure();
      if (state.open && (phone ? blocking.some(function (r) { var pb = panelBox(); return r.overlay && pb && hit(pb, r, 4); }) : dock.cramped) && blockKey() !== state.userBlockKey) {
        state.reopen = true; close({ noFocus: true, auto: true });
      } else if (!state.open && state.reopen && !blocking.some(function (r) { return r.overlay; }) && !state.compact) {
        state.reopen = false; open({ silent: true, auto: true });
      }
      if (state.menu) placeMenu();
      if (state.drag || actor.mode === 'carried' || floorBusy) return;
      var body = noGo(true);
      if (state.hang) { if (!bodyClear(actor.x, actor.y, body, 0)) letGo(); return; }
      if (state.perch) { if (!bodyClear(actor.x, actor.y, body)) dismount(); return; }
      if (airborne()) return;
      // on an errand and a drawer or dialog just slid in over him: drop the errand, step clear now
      if (state.busyActions && !inOverlay(body)) return;
      var hidden = phone && state.open && !state.peek;   // behind the full phone sheet: nothing to step off
      if (!state.compact) {
        if (bodyClear(actor.x, floorY(), body)) return;   // content under him: checkBlocking() steps aside once the page settles
        var sp0 = findRest({ x: state.open && !phone ? homeX() : actor.x, y: floorY() });
        if (!sp0) { if (!hidden) setCompact(true); return; }
        if (!sp0.ledge && Math.abs(sp0.x - actor.x) < 140 && !pathBlocked(actor.x, sp0.x, body)) restTo(sp0);
        else { motionToken++; jumpTo(sp0); }
        return;
      }
      // tucked away: come back out once a free spot has held for two checks in a row (no flicker while you scroll)
      if (hidden || state.busyActions || dirBusy() || W.scrollY !== surfaceY) { surfaceY = W.scrollY; surfaceOk = 0; placeTab(); return; }
      var sp = findRest({ x: state.lastFloorX || homeX(), y: floorY() });
      if (!sp) { surfaceOk = 0; placeTab(); return; }
      if (++surfaceOk < 2) return;
      surfaceOk = 0; setCompact(false, sp);
    }
    var surfaceY = 0;
    // straight to a spot with a quick fade (no walk): out of a drawer's way, or when the way there is blocked
    function jumpTo(sp) {
      state.perch = null;
      return fadeMove(sp.x, sp.y).then(function () {
        if (sp.ledge && sp.ledge.isConnected) state.perch = { el: sp.ledge, offX: actor.x - sp.ledge.getBoundingClientRect().left, since: performance.now() };
        actor.face(0);
      });
    }
    // compact: a head-and-shoulders tab at the nearest free edge; hidden entirely when there is none
    function setCompact(on, sp) {
      if (on === state.compact) { if (on) placeTab(); return; }
      state.compact = on;
      root.classList.toggle('l1-compact', on);
      if (on) {
        state.lastFloorX = actor.x; motionToken++;
        if (state.perch) state.perch = null;
        if (state.hang) { state.hang = null; actor.mode = 'idle'; }
        if (actor.mode === 'walk' || actor.mode === 'hop' || actor.mode === 'fall' || actor.mode === 'leap') actor.cancel();
        tabActor.bagCount = actor.bagCount;
        placeTab();
      } else {
        tabEl.classList.remove('is-in'); setTimeout(function () { if (!state.compact) tabEl.hidden = true; }, 260);
        if (typeof sp === 'number') sp = { x: sp, y: floorY(), ledge: null };
        actor.x = sp.x; actor.y = sp.y; actor.face(0);
        if (sp.ledge && sp.ledge.isConnected) state.perch = { el: sp.ledge, offX: actor.x - sp.ledge.getBoundingClientRect().left, since: performance.now() };
        place();
        charEl.classList.add('l1-fade'); setTimeout(function () { charEl.classList.remove('l1-fade'); }, 40);
        if (!RM) actor.gesture('hello', { dur: 1.2 });
      }
      dockPanel(); if (state.open) measure();
      layoutBubble(); if (state.menu) placeMenu();
    }
    var tabSide = 1, tabBox = null;
    // the tab's cost at box b: -1 over a control, a link, a figure or a tooltip; text costs a lot, a card's padding a
    // little; an empty edge nothing. (It is a small round peek at the very edge, so a card's frame under it is fine.)
    function tabCost(b) {
      var list = contentRects(), c = 0, ib = { l: b.l + 5, t: b.t + 5, r: b.r - 5, b: b.b - 5 };
      for (var i = 0; i < list.length; i++) {
        var k = list[i]; if (!(k.l < ib.r && k.r > ib.l && k.t < ib.b && k.b > ib.t)) continue;
        if (k.kind === 'ctl' || k.kind === 'fig' || k.kind === 'tip') return -1;
        c += k.kind === 'box' ? .3 : 12;
      }
      return c;
    }
    function tabSpotOk(b, rs) {
      for (var i = 0; i < rs.length; i++) if (hit(b, rs[i], 8)) return false;
      var c = tabCost(b); return c >= 0 && c < 12;
    }
    function placeTab() {
      if (!state.compact) return;
      if (state.open) { tabEl.classList.remove('is-in'); tabEl.hidden = true; return; }   // the open panel is his presence
      var S = phone ? 52 : 60, rs = avoidRects(), best = null;
      if (tabBox && !tabEl.hidden && tabBox.s === S && tabSpotOk({ l: tabBox.x, t: tabBox.y, r: tabBox.x + S, b: tabBox.y + S }, rs)) return;   // still a good spot
      var pref = (state.lastFloorX || V.r) > V.l + V.w / 2 ? 1 : -1, sides = [pref, -pref], bestCost = 1e9;
      var swr = null; rs.forEach(function (r) { if (r.kind === 'switcher') swr = r; });
      var top = Math.max(V.t + 72, headerBottom() + 10);
      for (var si = 0; si < 2; si++) {
        var side = sides[si];
        // flush with the edge, or peeking in from just past it (a third of him off screen) where the gutter is narrow
        [12, 6, -Math.round(S * .3)].forEach(function (inset, ii) {
          var x = side > 0 ? V.r - S - inset : V.l + inset;
          for (var y = V.b - S - 18; y >= top; y -= 12) {
            var b = { l: x, t: y, r: x + S, b: y + S }, ok = true;
            for (var i = 0; i < rs.length && ok; i++) if (hit(b, rs[i], 8)) ok = false;
            if (!ok) continue;
            var c = tabCost(b); if (c < 0) continue;   // never over a control, a link or a figure, even at its edge
            c += (si ? .6 : 0) + ii * .25 + (V.b - y) / V.h * 2.5;
            if (swr && hit(b, swr, 40)) c += 1;
            if (c < bestCost) { bestCost = c; best = { x: x, y: y, side: side }; }
          }
        });
      }
      if (!best) { tabEl.classList.remove('is-in'); tabEl.hidden = true; root.classList.add('l1-tab-none'); return; }
      root.classList.remove('l1-tab-none');
      tabSide = best.side;
      tabBox = { x: best.x, y: best.y, s: S };
      tabEl.style.setProperty('--tx', best.x.toFixed(0) + 'px'); tabEl.style.setProperty('--ty', best.y.toFixed(0) + 'px');
      tabEl.classList.toggle('is-left', best.side < 0);
      if (tabEl.hidden) { tabEl.hidden = false; void tabEl.offsetWidth; tabActor.gesture('hello', { dur: 1.4 }); }
      tabEl.classList.add('is-in');
    }
    // a full-screen page dialog or menu: he steps out until it closes
    function setAway(on) {
      if (on === state.away) return;
      state.away = on;
      root.classList.toggle('l1-away', on);
      if (on) {
        motionToken++; clearHighlight();
        if (state.open) { state.reopen = true; close({ noFocus: true, auto: true }); }
        menuClose();
      }
      renderBubble(true);   // the tour card (if any) re-docks: over the drawer, or back beside him
    }

    // ---- highlight ring (his own, for drops and chat cards; the agent draws its own .luca-ring for plans) ----
    function topAt(x, y) {
      var els = D.elementsFromPoint ? D.elementsFromPoint(x, y) : [];
      for (var i = 0; i < els.length; i++) if (!root.contains(els[i])) return els[i];
      return null;
    }
    function covered(el) {
      var r = el.getBoundingClientRect(), seen = 0, tried = 0;
      [[.5, .5], [.22, .3], [.78, .7], [.3, .78], [.72, .25]].forEach(function (f) {
        var x = r.left + r.width * f[0], y = r.top + r.height * f[1];
        if (x < V.l + 1 || x > V.r - 1 || y < V.t + 1 || y > V.b - 1) return;
        tried++;
        var t = topAt(x, y);
        if (t && (t === el || el.contains(t) || t.contains(el))) seen++;
      });
      return tried > 0 && seen === 0;
    }
    function ringAllowed(el) {
      if (!el || !el.isConnected || covered(el)) return false;
      var r = el.getBoundingClientRect(), b = { l: r.left - 6, t: r.top - 6, r: r.right + 6, b: r.bottom + 6 }, rs = avoidRects();
      for (var i = 0; i < rs.length; i++) {
        var z = rs[i]; if (z.kind === 'switcher') continue;
        if (z.el && (z.el === el || z.el.contains(el))) continue;
        if (hit(b, z, 0)) return false;
      }
      return true;
    }
    function highlight(el, ms) {
      if (!el || state.away || !ringAllowed(el)) return false;
      state.hl = { el: el, until: performance.now() + (ms || 2800), checkAt: 0 };
      var cs = getComputedStyle(el);
      hlEl.style.borderRadius = cs.borderRadius && cs.borderRadius !== '0px' ? cs.borderRadius : '12px';
      hlEl.classList.remove('is-on'); void hlEl.offsetWidth; hlEl.classList.add('is-on');
      trackHighlight();
      return true;
    }
    function clearHighlight() { hlEl.classList.remove('is-on'); state.hl = null; }
    function trackHighlight() {
      var h = state.hl; if (!h) return;
      var now = performance.now();
      if (now > h.until || !h.el.isConnected) { clearHighlight(); return; }
      if (now > h.checkAt) { h.checkAt = now + 200; if (!ringAllowed(h.el)) { clearHighlight(); return; } }
      var r = h.el.getBoundingClientRect(), pad = 6;
      hlEl.style.transform = 'translate3d(' + (r.left - pad) + 'px,' + (r.top - pad) + 'px,0)';
      hlEl.style.width = (r.width + pad * 2) + 'px'; hlEl.style.height = (r.height + pad * 2) + 'px';
    }

    // ---- targets ----
    function visible(el) {   // rendered, not see-through, not inert (an offscreen element still counts: we scroll to it)
      if (!el || !el.isConnected || el.closest('[inert]')) return false;
      var r = el.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false;
      if (getComputedStyle(el).visibility === 'hidden') return false;
      for (var e = el; e && e.nodeType === 1 && e !== D.documentElement; e = e.parentElement) { var cs = getComputedStyle(e); if (cs.display === 'none' || +cs.opacity < .08) return false; }
      return true;
    }
    function findTarget(key) {
      if (!key) return null;
      if (key.nodeType === 1) return key;
      var el = null;
      try { if (W.GreyPage && W.GreyPage.target) el = W.GreyPage.target(key); } catch (e) { el = null; }
      if (visible(el)) return el;
      var all = D.querySelectorAll('[data-luca="' + String(key).replace(/["\\]/g, '\\$&') + '"]'), best = null, bestScore = -1e9;
      for (var i = 0; i < all.length; i++) {
        var a = all[i]; if (root.contains(a) || !visible(a)) continue;
        var r = a.getBoundingClientRect(), inView = r.bottom > V.t && r.top < V.b;
        var s = (inView ? 1e6 : 0) - Math.abs(r.top + r.height / 2 - (V.t + V.h / 2));
        if (s > bestScore) { bestScore = s; best = a; }
      }
      return best || null;
    }
    function isFixed(el) { for (var e = el; e && e !== D.body; e = e.parentElement) { var p = getComputedStyle(e).position; if (p === 'fixed' || p === 'sticky') return true; } return false; }
    function centerOf(el) {   // the visible middle of it (a tall element: the middle of its top part)
      var r = el.getBoundingClientRect();
      var l = Math.max(V.l, r.left), t = Math.max(V.t, r.top), rr = Math.min(V.r, r.right), b = Math.min(V.b, r.bottom);
      if (rr <= l || b <= t) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      return { x: (l + rr) / 2, y: t + Math.min(b - t, 120) / 2 };
    }

    // ================= the body (LucaAgent calls these through the director) =================
    var motionToken = 0, returnTimer = 0;
    function mine(tok) { return tok === motionToken; }
    function faceTo(x) { actor.face(x < actor.x ? -1 : 1); }
    function sideOf() { return actor.fFacing === 1 ? -1 : 1; }   // the free (pointing) arm's side on screen
    function shoulder() { return { x: actor.x + sideOf() * 28 * H / 320, y: actor.y - 144 * H / 320 }; }
    async function unperch() {
      if (state.hang) { await letGo(); await grounded(); }
      if (state.perch) { await dismount(); await grounded(); }
    }

    // travelTo(elOrRect, {how, near, why}): walk the floor, hop or climb onto a ledge at the target, or hang from the header
    async function travelTo(t, o) {
      o = o || {};
      var tok = ++motionToken;
      clearTimeout(returnTimer); workedAt = performance.now();
      if (state.gated || state.away || state.drag) return false;
      if (!replied) { replied = true; typing(false); renderBubble(); }   // he is on his way: that is the answer
      if (state.menu) menuClose();
      var el = t && t.nodeType === 1 ? t : null, spot = el ? null : t;
      if (!el && !(spot && isFinite(spot.left))) return false;
      if (el && !el.isConnected) return false;
      if (phone && state.open && !state.peek) { setPeek(true, true); await wait(260); }
      if (state.compact) {   // tucked away: look over at it, and step out at a clear spot near it
        var c0 = el ? centerOf(el) : { x: spot.left, y: spot.top };
        tabActor.lookAt(c0.x, c0.y, 2);
        var sp0 = findRest({ x: c0.x, y: c0.y }, { vy: .5, ledgePen: 60, avoid: el ? [box(el.getBoundingClientRect(), 10)] : null });
        // an errand on an element with nowhere clear in view: step out anyway; he only passes through, and he tucks
        // away again afterwards if there is still nowhere clear to stand
        if (!sp0 && el) { var fx0 = freeFloorX(c0.x, null, null, true); if (fx0 != null) sp0 = { x: fx0, y: floorY(), ledge: null }; }
        if (!sp0) return false;
        setCompact(false, sp0); await wait(RM ? 0 : 180);
        if (!mine(tok)) return false;
      }
      state.busyActions++;
      try {
        if (spot) return await goSpot(spot, o, tok);
        // desktop: the open panel covers the target -> fold it to its strip while he works
        if (state.open && !phone && !state.peek) { var pb = panelBox(); if (pb && hit(box(el.getBoundingClientRect()), pb, 8)) { setPeek(true, true); peekedForWork = true; await wait(260); } }
        if (o.how !== 'walk') {
          var bar = hangBar(el);
          if (bar) return await goHang(el, bar, o, tok);
        }
        return await goNear(el, o, tok);
      } catch (e) { console.warn('Luca 1 travel', e); return false; }
      finally {
        state.busyActions = Math.max(0, state.busyActions - 1); workedAt = performance.now();
        if (mine(tok)) scheduleReturn();
      }
    }
    // follow mode's "stand here" rect: the floor below it, clear of what the visitor clicked
    async function goSpot(s, o, tok) {
      var near = s.beside && s.beside.isConnected ? s.beside.getBoundingClientRect() : null;
      var want = s.left + (s.width || 0) / 2;
      var c = near ? { x: near.left + near.width / 2, y: near.top + near.height / 2 } : { x: want, y: s.top };
      var sp = findRest({ x: want, y: Math.min(c.y + H * .5, floorY()) }, { avoid: near ? [box(near, 10)] : null, vy: .6, ledgePen: 60 });
      if (!sp) return false;
      if (sp.ledge) {
        var ok = await goPerch({ el: sp.ledge, x: sp.x, top: sp.y }, s.beside && s.beside.isConnected ? s.beside : sp.ledge, o, tok);
        if (mine(tok) && !(s.beside && s.beside.isConnected)) actor.face(0);
        return ok;
      }
      await unperch(); if (!mine(tok)) return false;
      if (Math.abs(sp.x - actor.x) > 4) await walk(sp.x, { faceEnd: false, speed: travelSpeed(sp.x) });
      if (!mine(tok)) return false;
      faceTo(c.x); actor.lookAt(c.x, c.y, 2.6);
      return true;
    }
    // a fixed bar across the top (the site header) that holds the target: he can hang from its bottom edge
    function hangBar(el) {
      for (var e = el, n = 0; e && e !== D.body && n < 12; e = e.parentElement, n++) {
        var p = getComputedStyle(e).position;
        if (p === 'fixed' || p === 'sticky') {
          var r = e.getBoundingClientRect();
          // the site header: pinned at the top (a thin notice bar may sit above it), not too tall, nearly full width
          return r.top <= V.t + 48 && r.bottom > V.t + 30 && r.height >= 30 && r.height <= Math.min(170, V.h * .24) && r.width >= V.w * .6 ? e : null;
        }
      }
      return null;
    }
    async function goHang(el, bar, o, tok) {
      var c = centerOf(el), x = clamp(c.x, minX(), maxX()), gy = function () { return hangY(bar); };
      if (!bodyClear(x, gy(), noGo(true), 0)) return goFloor(el, o, tok);   // a drawer hangs below the header there
      if (state.hang && state.hang.bar === bar) {
        if (Math.abs(actor.x - x) > 4) await shimmy(x);
      } else {
        await unperch(); if (!mine(tok)) return false;
        var under = clamp(x + (x > actor.x ? -1 : 1) * Wd * .25, minX(), maxX());
        if (Math.abs(under - actor.x) > 8) await walk(under, { faceEnd: false, speed: travelSpeed(under), transit: true });
        if (!mine(tok) || state.compact) return false;
        await grounded();
        actor.mood('excited', 1.4);
        state.hang = { bar: bar, el: el };
        if (RM) { charEl.classList.add('l1-fade'); await wait(180); }
        await actor.leapTo(x, gy, { hang: true });
        if (RM) charEl.classList.remove('l1-fade');
        if (actor.mode !== 'hang') { state.hang = null; return false; }
        await wait(RM ? 0 : 300);   // the catch: let the swing settle a beat before he reaches
      }
      if (!mine(tok)) return false;
      faceTo(c.x); actor.lookAt(c.x, c.y, 2.6);
      return true;
    }
    // ledges at the target: the element itself (wide enough) or a card or row around it, with headroom for him
    function ledgeCands(el) {
      var out = [], n = 0;
      for (var e = el; e && e !== D.body && n < 7; e = e.parentElement, n++) {
        if (root.contains(e)) break;
        var r = e.getBoundingClientRect();
        if (r.width >= Math.max(64, Wd * .9) && r.height >= 18 && !isFixed(e)) out.push({ el: e, r: r });
      }
      return out;
    }
    function perchFor(el, o) {
      var hb = headerBottom(), fl = floorY(), rs = noGo(true), blocks = blockRects();
      var tc = centerOf(el), tr = el.getBoundingClientRect(), cands = ledgeCands(el), why = o.why || 'travel';
      var best = null, bestS = 1e18;
      for (var i = 0; i < cands.length; i++) {
        var c = cands[i], r = c.r;
        if (i > 0 && tr.top - r.top > H * 1.5) break;   // an ancestor ledge far above the target is no help
        if (r.top - H * .97 < Math.max(V.t, hb) + 4) continue;   // no headroom under the header
        if (r.top > fl - H * .32 || r.top < V.t) continue;
        if (r.right < V.l + 24 || r.left > V.r - 24) continue;
        var m = Math.max(Wd * .5, 24), lo = Math.max(minX(), r.left + m * .6), hi = Math.min(maxX(), r.right - m * .6);
        if (lo > hi) continue;
        // figures: stand at a corner, away from the dot he hovers and its tooltip; else right above the target
        var xs = why === 'hover' ? [hi, lo, hi - Wd, lo + Wd] : [tc.x, tc.x + Wd * .7, tc.x - Wd * .7, tc.x + Wd * 1.4, tc.x - Wd * 1.4, hi, lo];
        for (var k = 0; k < xs.length; k++) {
          var x = clamp(xs[k], lo, hi);
          if (!bodyClear(x, r.top, rs, 4)) continue;
          var cost = blockCost(parkBox(x, r.top), blocks); if (cost >= 100) continue;
          var s = cost * 300 + Math.abs(x - tc.x) * .5 + i * 120 + k * 4;
          if (s < bestS) { bestS = s; best = { el: c.el, x: x, top: r.top, own: c.el === el }; }
        }
        if (best && i === 0) break;
      }
      return best;
    }
    // the top edge of a block under (x, y): a ledge to climb by
    function ledgeAt(x, y, exclude) {
      var t = topAt(x, y);
      for (var e = t; e && e !== D.body && e !== D.documentElement; e = e.parentElement) {
        var r = e.getBoundingClientRect();
        if (r.top < y - 30) break;
        if (r.top <= y && r.width >= 90 && r.height >= 24 && e !== exclude && !isFixed(e)) return { el: e, top: r.top };
      }
      return null;
    }
    function midLedge(x0, x1, yTop, yFloor, exclude) {
      var rs = noGo(true), blocks = blockRects(), best = null, bestD = 1e9, midY = (yTop + yFloor) / 2;
      var xs = [x1, (x0 + x1) / 2, x0];
      for (var i = 0; i < xs.length && !best; i++) {
        var x = clamp(xs[i], minX(), maxX());
        for (var y = yFloor - H * .7; y > yTop + H * 1.05; y -= 24) {
          var L = ledgeAt(x, y, exclude); if (!L) continue;
          if (!bodyClear(x, L.top, rs, 4) || blockCost(parkBox(x, L.top), blocks) >= 100) continue;
          var d = Math.abs(L.top - midY); if (d < bestD) { bestD = d; best = { el: L.el, x: x, top: L.top }; }
        }
      }
      return best;
    }
    function hop(x, yFn, o) { return RM ? fadeMove(x, yFn) : actor.hopTo(x, yFn, o); }
    async function goPerch(p, el, o, tok) {
      var ledge = p.el, top = function () { return ledge.isConnected ? ledge.getBoundingClientRect().top : actor.y; };
      if (state.perch && state.perch.el === ledge) {
        if (Math.abs(actor.x - p.x) > 4) { if (RM) await fadeMove(p.x, top); else await actor.walkTo(p.x, { faceEnd: false, speed: travelSpeed(p.x) }); }
      } else {
        if (state.hang) { await letGo(); await grounded(); }
        var fromLedge = !!(state.perch && state.perch.el.isConnected && actor.mode === 'idle');
        if (fromLedge && Math.abs(top() - actor.y) < H * 2.6 && Math.abs(p.x - actor.x) < Math.max(420, V.w * .45)) {
          state.perch = null; await hop(p.x, top);   // card to card
        } else {
          if (state.perch) { await dismount(); await grounded(); }
          if (!mine(tok) || state.compact) return false;
          var under = clamp(p.x + (p.x > actor.x ? -1 : 1) * Wd * .25, minX(), maxX());
          if (Math.abs(under - actor.x) > 6) await walk(under, { faceEnd: false, speed: travelSpeed(under), transit: true });
          if (!mine(tok) || state.compact) return false;
          await grounded();
          // a tall climb: a ledge on the way up first (a card, a panel), then the target
          var mid = !RM && floorY() - top() > H * 2.8 ? midLedge(actor.x, p.x, top(), floorY(), ledge) : null;
          if (mid && mid.el.isConnected) {
            var mt = function () { return mid.el.isConnected ? mid.el.getBoundingClientRect().top : actor.y; };
            await hop(mid.x, mt);
            if (mid.el.isConnected && Math.abs(actor.y - mt()) < 4) state.perch = { el: mid.el, offX: actor.x - mid.el.getBoundingClientRect().left, since: performance.now() };
            if (!mine(tok)) return false;
            await wait(120);
            if (!mine(tok)) return false;
            state.perch = null;
          }
          // the last stretch: a hop, or for a big rise a leap that arrives with no speed left
          if (!RM && actor.y - top() > H * 2.2) await actor.leapTo(p.x, top);
          else await hop(p.x, top);
        }
        // standing on it now, even if a newer errand has taken over: that errand must know where his feet are
        if (ledge.isConnected && Math.abs(actor.y - top()) < 4) state.perch = { el: ledge, offX: actor.x - ledge.getBoundingClientRect().left, since: performance.now() };
        if (!mine(tok)) return false;
      }
      if (!mine(tok)) return false;
      if (state.perch) state.perch.offX = actor.x - ledge.getBoundingClientRect().left;
      var c = centerOf(el); faceTo(c.x); actor.lookAt(c.x, c.y, 2.6);
      return true;
    }
    // beside the target, never on it: the nearest clear spot around it (the floor, or the top edge of a card near it),
    // so he can point at it, reach it or send a spark to press it, and stay there while he talks about it. A button or
    // a field is never a ledge, so he stands beside the control he is showing, not on it.
    async function goNear(el, o, tok) {
      var r = el.getBoundingClientRect(), c = centerOf(el);
      var avoid = [box(r, phone ? 8 : 12)];
      var want = { x: c.x, y: Math.min(c.y + H * .5, floorY()) };
      var sp = findRest(want, { avoid: avoid, vy: .6, ledgePen: 50, ledges: o.how !== 'walk' });
      // nowhere clear: where he covers the least (padding before text, text before a control), still beside it
      if (!sp) { sp = findRestSoft(want, { avoid: avoid }); if (sp) errandAt = performance.now(); }
      if (!sp) return goFloor(el, o, tok);
      if (sp.ledge) return goPerch({ el: sp.ledge, x: sp.x, top: sp.y }, el, o, tok);
      await unperch(); if (!mine(tok)) return false;
      if (Math.abs(sp.x - actor.x) > 4) await walk(sp.x, { faceEnd: false, speed: travelSpeed(sp.x) });
      if (!mine(tok)) return false;
      faceTo(c.x); actor.lookAt(c.x, c.y, 2.6);
      return true;
    }
    async function goFloor(el, o, tok) {
      await unperch(); if (!mine(tok)) return false;
      var c = centerOf(el), r = el.getBoundingClientRect();
      // stand beside it, never on it
      var fx = freeFloorX(c.x, null, [box(r, 8)]);
      if (fx == null) fx = freeFloorX(c.x);
      // the whole floor is controls or figures (a phone hero, a full-width chart): he is on an errand, so he stands at
      // the nearest clear-of-zones spot anyway, at the edge of a wide target, and goHome() tucks him away afterwards.
      // (Vanishing into the tab mid-errand read as "Luca disappeared".)
      if (fx == null) {
        var wide = r.right - r.left > V.w * .7, want = wide ? (c.x > V.l + V.w / 2 ? minX() : maxX()) : c.x;
        fx = freeFloorX(want, null, [box(r, 8)], true);
        if (fx == null) fx = freeFloorX(want, null, null, true);
        if (fx != null) errandAt = performance.now();
      }
      if (fx == null) { setCompact(true); return false; }
      if (Math.abs(fx - actor.x) > 4) await walk(fx, { faceEnd: false, speed: travelSpeed(fx) });
      if (!mine(tok)) return false;
      faceTo(c.x); actor.lookAt(c.x, c.y, 2.6);
      return true;
    }

    // point(el): face it and point (the agent draws the ring)
    function pointAt(el) {
      if (!el || !el.isConnected || state.gated || state.away) return Promise.resolve();
      var c = centerOf(el);
      if (state.compact) { tabActor.lookAt(c.x, c.y, 2.4); return Promise.resolve(); }
      clearTimeout(returnTimer); workedAt = performance.now();
      faceTo(c.x); actor.lookAt(c.x, c.y, 2.8);
      if (state.hang) { actor.hangReachXT = clamp((c.x - actor.x) * 320 / H * actor.fFacing * .4, -22, 22); setTimeout(function () { actor.hangReachXT = 0; }, 1400); return wait(160); }
      var onIt = state.perch && (state.perch.el === el || state.perch.el.contains(el) || el.contains(state.perch.el)) && c.y > actor.y - 6;
      var s = shoulder(), dx = c.x - s.x, dy = c.y - s.y;
      if (Math.abs(dx) < Wd * .2) dx = (dx < 0 ? -1 : 1) * Wd * .4;
      if (onIt) actor.gesture('point', { dx: -.66, dy: .75, dur: 2.8 });
      else if (dy < -H * .6 && Math.abs(dx) < Math.abs(dy) * .6) actor.gesture('pointUp', { dur: 2.8 });
      else actor.gesture('point', { dx: -Math.abs(dx), dy: dy, dur: 2.8 });
      if (!tourActive()) scheduleReturn();
      return wait(180);
    }
    // tap(el): a visible press that resolves at the moment of contact (the agent then clicks and draws the ripple)
    var lastTap = null;
    function tapAt(el) {
      if (!el || !el.isConnected || state.gated || state.away) return Promise.resolve();
      clearTimeout(returnTimer); workedAt = performance.now();
      var c = centerOf(el), t0 = performance.now();
      var note = function (kind) { lastTap = { kind: kind, x: Math.round(c.x), y: Math.round(c.y), ms: Math.round(performance.now() - t0) }; };
      if (state.compact) { tabEl.classList.remove('is-press'); void tabEl.offsetWidth; tabEl.classList.add('is-press'); return wait(140).then(function () { note('tab'); }); }
      if (state.hang) return hangTap(c).then(function () { note('hang'); });
      var r = el.getBoundingClientRect();
      var onIt = state.perch && (state.perch.el === el || el.contains(state.perch.el)) && (actor.mode === 'idle' || actor.mode === 'land' || actor.mode === 'settle') && actor.x > r.left - 4 && actor.x < r.right + 4;
      if (onIt && !RM) return grounded().then(function () { return stompTap(el, c); }).then(function () { note('stomp'); });
      return reachTap(c).then(function (k) { note(k); });
    }
    function stompTap(el, c) {   // a small hop on the button he stands on: contact on landing
      return new Promise(function (res) {
        var done = false, prev = actor.onLand;
        var fin = function () { if (done) return; done = true; actor.onLand = prev; contact(c.x, c.y); res(true); };
        faceTo(c.x); actor.mood('happy', 1.4); actor.gesture('point', { dx: -.6, dy: .8, dur: .7 });
        setTimeout(function () {
          actor.onLand = function (k, v) { if (prev) prev(k, v); if (k === 'hop') fin(); };
          actor.hopTo(actor.x, function () { return el.isConnected ? el.getBoundingClientRect().top : actor.y; }, { h: H * .17 }).then(fin);
        }, 140);
        setTimeout(fin, 1400);
      });
    }
    function reachTap(c) {   // lean in and press; a spark from his fingertip carries the press the rest of the way
      return new Promise(function (res) {
        var s = shoulder(), dx = c.x - s.x, dy = c.y - s.y, d = Math.sqrt(dx * dx + dy * dy) || 1, arm = 54 * H / 320;
        faceTo(c.x); actor.lookAt(c.x, c.y, 1.8);
        if (RM) { actor.gesture('point', { dx: -Math.abs(dx), dy: dy, dur: .9 }); setTimeout(function () { contact(c.x, c.y); res('point'); }, 140); return; }
        var near = d < arm * 1.9;
        s = shoulder();   // faceTo may have mirrored him
        dx = c.x - s.x; dy = c.y - s.y;
        actor.gesture(near ? 'press' : 'point', near ? { dx: -Math.abs(dx), dy: dy } : { dx: -Math.abs(dx), dy: dy, dur: 1.1 });
        setTimeout(function () {
          var s2 = shoulder(), ux = (c.x - s2.x) / (Math.sqrt(Math.pow(c.x - s2.x, 2) + Math.pow(c.y - s2.y, 2)) || 1), uy = (c.y - s2.y) / (Math.sqrt(Math.pow(c.x - s2.x, 2) + Math.pow(c.y - s2.y, 2)) || 1);
          var tip = { x: s2.x + ux * arm, y: s2.y + uy * arm }, gap = Math.sqrt(Math.pow(c.x - tip.x, 2) + Math.pow(c.y - tip.y, 2));
          if (gap < 12) { contact(c.x, c.y); res('press'); return; }
          spark(tip, c, clamp(70 + gap * .55, 110, 420)).then(function () { res(near ? 'press' : 'spark'); });
        }, near ? 170 : 210);
      });
    }
    function hangTap(c) {   // hanging from the header: let go with one hand and press the link above
      return new Promise(function (res) {
        faceTo(c.x); actor.lookAt(c.x, c.y, 1.6);
        var k = 320 / H, handX = actor.x + sideOf() * 44 / k, gripY = actor.y - HANG_K * H;
        actor.hangReachT = clamp((gripY - c.y) * k + 6, 6, 70);
        actor.hangReachXT = clamp((c.x - handX) * k * actor.fFacing, -46, 46);
        actor.hangSwing.v += (c.x > actor.x ? -1 : 1) * 6;
        setTimeout(function () { contact(c.x, c.y); res(true); }, RM ? 60 : 210);
        setTimeout(function () { actor.hangReachT = 0; actor.hangReachXT = 0; }, RM ? 300 : 620);
      });
    }
    function spark(a, b, ms) {
      return new Promise(function (res) {
        var mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - Math.min(60, Math.abs(b.x - a.x) * .18 + 10);
        try {
          tapFx.animate([
            { transform: 'translate3d(' + a.x.toFixed(1) + 'px,' + a.y.toFixed(1) + 'px,0) scale(.4)', opacity: 0 },
            { transform: 'translate3d(' + a.x.toFixed(1) + 'px,' + a.y.toFixed(1) + 'px,0) scale(1)', opacity: 1, offset: .1 },
            { transform: 'translate3d(' + mx.toFixed(1) + 'px,' + my.toFixed(1) + 'px,0) scale(1.1)', opacity: 1, offset: .55 },
            { transform: 'translate3d(' + b.x.toFixed(1) + 'px,' + b.y.toFixed(1) + 'px,0) scale(1.25)', opacity: 1, offset: .94 },
            { transform: 'translate3d(' + b.x.toFixed(1) + 'px,' + b.y.toFixed(1) + 'px,0) scale(.3)', opacity: 0 }
          ], { duration: ms / .94, easing: 'cubic-bezier(.45,.05,.25,1)' });
        } catch (e) { /* no WAAPI: the contact flash alone */ }
        setTimeout(function () { contact(b.x, b.y); res(true); }, ms);
      });
    }
    var contactEl = null;
    function contact(x, y) {   // a small bright press flash at the point of contact
      if (RM) return;
      if (!contactEl) { contactEl = D.createElement('i'); contactEl.className = 'l1-contact'; contactEl.setAttribute('aria-hidden', 'true'); root.appendChild(contactEl); }
      contactEl.style.left = x.toFixed(0) + 'px'; contactEl.style.top = y.toFixed(0) + 'px';
      contactEl.classList.remove('is-on'); void contactEl.offsetWidth; contactEl.classList.add('is-on');
    }
    function idleBody() {
      motionToken++;
      ['point', 'pointUp', 'press'].forEach(function (g) { actor.clearGesture(g); });
      scheduleReturn(900);
      return Promise.resolve();
    }
    function emote(m) {
      m = m || 'happy';
      actor.mood(m, 3); tabActor.mood(m, 3);
      if (m === 'excited') { if (!RM && !state.hang) actor.gesture('cheer', { dur: 1.4 }); burst(12); }
      else if (m === 'proud') { actor.gesture('present', { dur: 1.2 }); burst(6); }
      else if (m === 'apologetic' || m === 'concerned') { if (!state.hang) actor.gesture('shrug'); }
      return Promise.resolve();
    }
    function bodySay(text, mood) {
      var Dr = W.LucaDirector;
      if (Dr && typeof Dr.speak === 'function') return Dr.speak(text, { mood: mood });
      ui.caption(text, { mood: mood });
      return wait(clamp(String(text || '').length * 55, 1200, 6000));
    }
    var body = {
      travelTo: function (t, o) { return travelTo(t, o); },
      tap: function (el) { return tapAt(el); },
      point: function (el) { return pointAt(el); },
      say: function (text, mood) { return bodySay(text, mood); },
      idle: function () { return idleBody(); },
      emote: function (m) { return emote(m); }
    };

    // after a plan, wander back to a resting spot on the floor (clear of controls), unless something else happens
    var peekedForWork = false;
    function scheduleReturn(ms) {
      clearTimeout(returnTimer);
      returnTimer = setTimeout(goHome, ms || (state.open ? 5200 : 7000));
    }
    async function goHome() {
      if (state.busyActions || state.drag || actor.mode === 'carried' || state.menu || state.listen !== 'idle') return;
      if (tourActive() || dirBusy()) { scheduleReturn(2500); return; }
      if (peekedForWork && state.open && state.autoPeek && !routeIsBid()) { peekedForWork = false; setPeek(false); }
      var tok = ++motionToken;
      // the nearest clear spot: where he stands now if nothing is under him, else the floor or a card's top edge nearby
      var want = state.open || state.min ? homeX() : followOn() ? actor.x : clamp(actor.x, zone()[0], zone()[1]);
      var y = state.perch ? actor.y : floorY();
      if (!state.compact && !state.hang && Math.abs(want - actor.x) < 4 && !costAt(actor.x, y)) { actor.face(0); return; }
      var sp = findRest({ x: want, y: y });
      if (!sp) { if (state.hang) await letGo(); if (mine(tok)) setCompact(true); return; }
      if (state.compact) { setCompact(false, sp); return; }
      await goRest(sp, tok);
    }

    // ================= the speech card beside him =================
    // It picks a spot beside him (above his head, or to either side) that covers no no-go zone and no button.
    // A plain caption with no room waits (a small dot on him says there's something new) and shows once a spot frees up.
    var slot = null, bubW = 240, bubH = 60, cap = null, capTimer = 0, tourLine = '', talking = false, thinkAt = 0, replied = true, repliedAt = 0;
    var SLOTS = [{ side: 'top', f: .72 }, { side: 'top', f: .3 }, { side: 'left' }, { side: 'right' }, { side: 'top', f: .5 }, { side: 'top', f: .9 },
      { side: 'left', v: 'low' }, { side: 'right', v: 'low' }, { side: 'left', v: 'high' }, { side: 'right', v: 'high' }, { side: 'top', f: .1 }, { side: 'top', f: 1 },
      // a little higher, clear of a line of copy right above his head (the card's tail still points down at him)
      { side: 'top', f: .72, lift: 34 }, { side: 'top', f: .3, lift: 34 }, { side: 'top', f: .9, lift: 34 }, { side: 'top', f: .5, lift: 72 }];
    var PHONE_SLOTS = [{ side: 'left' }, { side: 'right' }, { side: 'top', f: .86 }, { side: 'top', f: .5 }, { side: 'top', f: .14 },
      { side: 'left', v: 'low' }, { side: 'left', v: 'high' }, { side: 'right', v: 'low' }, { side: 'right', v: 'high' },
      { side: 'top', f: .86, lift: 26 }, { side: 'top', f: .5, lift: 26 }];
    var PANEL_SLOTS = [{ side: 'top', f: .12 }, { side: 'top', f: .5 }, { side: 'left' }];
    var TAB_SLOTS = { r: [{ side: 'left' }, { side: 'top', f: .86 }, { side: 'top', f: .6 }], l: [{ side: 'right' }, { side: 'top', f: .14 }, { side: 'top', f: .4 }] };
    function anchor() {
      // tucked away with the panel open: the tab is hidden ("the open panel is his presence"), so the card speaks from
      // the panel's head (its avatar), never from the spot where the hidden tab last was
      if (state.compact && state.open && !panel.hidden) {
        var pr = panel.getBoundingClientRect();
        if (pr.width > 0) return { cx: pr.left + Math.min(46, pr.width / 2), top: pr.top, mid: pr.top + 34, l: pr.left, r: pr.right, panel: true };
      }
      if (state.compact && tabBox) return { cx: tabBox.x + tabBox.s / 2, top: tabBox.y, mid: tabBox.y + tabBox.s / 2, l: tabBox.x, r: tabBox.x + tabBox.s, tab: true };
      return { cx: actor.x, top: headTop(), mid: actor.y - H * .7, l: actor.x - Wd * .4, r: actor.x + Wd * .4, feet: actor.y };
    }
    function ringRects() {
      var out = [], els = D.querySelectorAll('.luca-ring');
      for (var i = 0; i < els.length; i++) {
        var e = els[i]; if (getComputedStyle(e).opacity === '0' || e.hidden) continue;
        var r = e.getBoundingClientRect(); if (r.width > 4 && r.height > 4 && r.bottom > V.t && r.top < V.b) out.push({ l: r.left, t: r.top, r: r.right, b: r.bottom, kind: 'ring' });
      }
      if (state.hl && hlEl.classList.contains('is-on')) { var h = hlEl.getBoundingClientRect(); if (h.width > 4) out.push({ l: h.left, t: h.top, r: h.right, b: h.bottom, kind: 'ring' }); }
      return out;
    }
    // the tour card over a full-screen drawer: the top or bottom edge, whichever keeps the ringed control and more of
    // the drawer's own text in view
    function awaySlot() {
      bubW = bubble.offsetWidth || 240; bubH = bubble.offsetHeight || 60;
      var best = null, bc = 1e9, rings = ringRects();
      [{ side: 'dock', at: 'bottom', away: true }, { side: 'dock', at: 'top', away: true }].forEach(function (s) {
        var b = slotBox(s, anchor()), c = coverCost(b);
        rings.forEach(function (k) { if (hit(b, k, 8)) c += 500; });
        if (c < bc) { bc = c; best = s; }
      });
      return best;
    }
    function slotBox(s, a) {
      var l, t;
      if (s.away) {
        l = clamp((V.l + V.r) / 2 - bubW / 2, V.l + 10, V.r - bubW - 10);
        t = s.at === 'top' ? V.t + 10 : V.b - bubH - 12;
        return { l: l, t: t, r: l + bubW, b: t + bubH };
      }
      if (s.side === 'dock') {   // phones: a tour card that cannot sit beside him without covering the target docks to an edge
        l = clamp(a.cx - bubW / 2, V.l + 10, V.r - bubW - 10);
        t = s.at === 'top' ? V.t + Math.max(headerBottom(), 0) + 10 : s.at === 'foot' ? Math.min(floorY(), V.b) - bubH - 12 : Math.min(a.top - bubH - 12, V.b - bubH - 10);
        return { l: l, t: t, r: l + bubW, b: t + bubH };
      }
      if (s.side === 'top') { l = clamp(a.cx - bubW * s.f, V.l + 10, V.r - bubW - 10); t = a.top - bubH - 12 - (s.lift || 0); }
      else {
        l = s.side === 'left' ? a.l - bubW - 12 : a.r + 12;
        var ty = s.v === 'low' && a.feet != null ? a.feet - bubH - 4 : s.v === 'high' ? a.top - 4 : a.mid - bubH / 2;
        t = clamp(ty, V.t + 8, V.b - bubH - 8);
      }
      return { l: l, t: t, r: l + bubW, b: t + bubH };
    }
    var CTA = 'button,input,select,textarea,[data-cta],[role="button"],.btn,[class*="btn"],[class*="cta"]';
    // what the card at box b would cover: controls, links, figures and tooltips cost the most, then text (headings, data,
    // copy) and images; a card's empty frame a little. 0 = only empty page under it.
    var COVER_W = { ctl: 10, fig: 9, tip: 30, text: 6, img: 4, box: .3 };
    function coverCost(b) {
      var list = contentRects(), c = 0, a = Math.max(1, (b.r - b.l) * (b.b - b.t));
      for (var i = 0; i < list.length; i++) {
        var k = list[i];
        var ox = Math.min(b.r + 3, k.r) - Math.max(b.l - 3, k.l), oy = Math.min(b.b + 3, k.b) - Math.max(b.t - 3, k.t);
        if (ox <= 0 || oy <= 0) continue;
        var f = ox * oy / Math.min(Math.max(1, (k.r - k.l) * (k.b - k.t)), a);
        c += (COVER_W[k.kind] || 1) * clamp(f * 3, .4, 1);
      }
      return c;
    }
    // stepped away (a page drawer or dialog fills the screen): only the tour card stays, docked over it, so a tour that
    // runs inside the drawer (the Bid List) keeps its step, Next, Do it for me and Stop (C-09)
    function bubbleOk() { return !(state.away && !state.tour) && !state.gated && !state.menu && !(phone && state.open && !state.peek); }
    var pendSize = null;
    function chooseSlot(prefer, force, size) {
      if (!bubbleOk()) return null;
      bubW = size ? size.w : bubble.offsetWidth || 240; bubH = size ? size.h : bubble.offsetHeight || 60;
      if (state.away) return awaySlot();
      var a = anchor(), rs = noGo(true), list = a.panel ? PANEL_SLOTS : a.tab ? TAB_SLOTS[tabSide > 0 ? 'r' : 'l'] : phone ? PHONE_SLOTS : SLOTS;
      if (a.panel) rs = rs.filter(function (r) { return r.kind !== 'panel'; });   // it sits on the panel's edge by design
      // keep off a page tooltip that is showing (the heat map's, while he explains it) and off the ring around the thing
      // he is showing: the card explains it, it never sits on it
      blockRects().forEach(function (k) { if (k.tip) rs.push(k); });
      ringRects().forEach(function (k) { rs.push({ l: k.l, t: k.t, r: k.r, b: k.b, ring: true }); });
      if (phone && (state.tour || force)) list = list.concat([{ side: 'dock', at: 'top' }, { side: 'dock', at: 'bottom' }, { side: 'dock', at: 'foot' }]);
      if (prefer) list = [prefer].concat(list.filter(function (s) { return s.side !== prefer.side || s.f !== prefer.f || s.v !== prefer.v || s.at !== prefer.at || s.lift !== prefer.lift; }));
      var best = null, bc = 1e9, fb = null, fbc = 1e9;
      // and never over him: the card is his voice, he stays in sight beside it
      var me = !a.tab && !a.panel && !state.compact ? { l: actor.x - Wd * .38, r: actor.x + Wd * .38, t: actor.y - H * .95, b: actor.y - 4 } : null;
      for (var i = 0; i < list.length; i++) {
        var s = list[i], b = slotBox(s, a);
        if (b.l < V.l + 6 || b.r > V.r - 6 || b.t < V.t + 6 || b.b > V.b - 4) continue;
        var bad = 0, onRing = 0; for (var k = 0; k < rs.length; k++) if (hit(b, rs[k], 6)) { bad++; if (rs[k].ring) onRing++; }
        // an edge dock is the fallback, not a first choice: a clear spot beside him (or his tab) reads as him talking
        var c = coverCost(b) + (s.side === 'dock' ? 4 : 0) + (me && hit(b, me, 2) ? 30 : 0);
        // the forced fallback may cover page text, never the ring around the thing he is showing
        if (c + bad * 20 + onRing * 400 < fbc) { fbc = c + bad * 20 + onRing * 400; fb = s; }
        if (bad) continue;
        if (prefer && i === 0 && c < 1.2) return s;
        if (c < bc) { bc = c; best = s; if (c < .05) break; }
      }
      // the card covers no text, data, control or figure (an empty card frame under it is fine). Presenting (mid-plan, or
      // just after he went to it), it may lie over a corner of the chart he is explaining, like a callout, but never over
      // its text, its tooltip, the ring or a no-go zone. Otherwise a plain caption waits (or goes to the folded panel).
      var lim = !a.tab && !a.panel && (dirBusy() || performance.now() - workedAt < 4000) ? 10 : 1.5;
      if (best && bc < lim) return best;
      return force ? (fb || list[0]) : null;
    }
    // round 3: a Mandarin line (the Vendor desk) carries an English gloss, shown small under the bubble text
    var glossMap = {};
    function noteGloss(text, g) { text = String(text || '').trim(); if (text && g) glossMap[text] = String(g); }
    function glossOf(text) { return glossMap[String(text || '').trim()] || ''; }
    function shortText(text) {   // phones: the first sentence, cut short; the full reply waits in the chat
      if (!phone || text.length <= 64) return text;
      var m = text.match(/^[\s\S]{12,}?([.!?](?=\s|$)|[\u3002\uff01\uff1f])/), t = m ? m[0] : text;
      t = t.replace(/ on The Grey(?=[.!?]$)/, '');
      if (t.length > 96) t = t.slice(0, 92).replace(/\s+\S*$/, '') + '\u2026';
      return t;
    }
    function setUnread(on) { state.unread = !!on; root.classList.toggle('l1-unread', !!on); }
    function capMs(text) { return phone ? clamp(1500 + text.length * 40, 2200, 4400) : clamp(2400 + text.length * 55, 3600, 9000); }
    function showCaption(text, ms, o) {
      o = o || {};
      text = String(text || '').trim();
      if (!text || state.gated) return;
      if (state.tour) { tourLine = text; renderBubble(); return; }
      var shown = shortText(text);
      // desktop: up while he says it (o.speechMs from the director) and long enough to read; phones: short and gone
      ms = ms || (phone ? capMs(shown) : Math.max(capMs(shown), Math.min(16000, (+o.speechMs || 0) + 700)));
      cap = { text: shown, full: text, of: o.of || null, ask: o.ask || null, chips: !phone && !state.open && Array.isArray(o.chips) ? o.chips.slice(0, 3) : null, until: performance.now() + ms };
      clearTimeout(capTimer); capTimer = setTimeout(capExpire, ms);
      renderBubble(true);
    }
    function capExpire() {
      if (!cap) return;
      // desktop: a long line stays up while he is still saying it; phones never hold the page that long
      if (talking && !phone && performance.now() < cap.until + 9000) { capTimer = setTimeout(capExpire, 350); return; }
      cap = null; renderBubble();
    }
    function hideCaption() { clearTimeout(capTimer); cap = null; state.pending = null; renderBubble(); }
    function flushPending() {
      var p = state.pending; if (!p) return;
      var now = performance.now();
      if (now > p.until || (state.open && !state.peek)) { state.pending = null; return; }
      if (!bubbleOk() || cap || state.tour) return;
      state.pending = null; showCaption(p.full, Math.max(2600, Math.min(p.ms, p.until - now)), { ask: p.ask, chips: p.chips });
      if (!cap) state.pending = p; else setUnread(false);
    }
    // what the card shows right now
    function renderBubble(fresh) {
      var tour = state.tour, hear = state.listen !== 'idle' && !state.menu, line = tour ? (tourLine || tour.say || '') : cap ? cap.text : '';
      var think = state.busy && !replied && !line && !tour && performance.now() - thinkAt > 250 && !(state.open && !state.peek);
      if (!(tour || line || hear || think) || !bubbleOk()) { hideBubbleEl(); return; }
      tourHead.hidden = tourActs.hidden = !tour;
      if (tour) {
        var name = tour.title || (tour.mode === 'guide' ? 'Guided tour' : 'Tour');
        tourK.textContent = tour.waitingForUser ? 'Your turn \u00b7 ' + name : name;
        tourN.textContent = (tour.i + 1) + ' / ' + tour.total;
        tourTitle.textContent = tour.step || '';
        tourTitle.hidden = !tourTitle.textContent;
        tourProg.style.width = (100 * (tour.i + 1) / Math.max(1, tour.total)).toFixed(1) + '%';
        // guide steps always offer "Do it for me" (C-16); pressed before the step waits for the visitor, it cuts his
        // line short and is held until the step waits, then runs (see pendingDoit)
        tourDo.hidden = !(tour.waitingForUser || tour.mode === 'guide');
        tourDo.classList.toggle('is-armed', !!(pendingDoit && pendingDoit.id === tour.id && pendingDoit.i === tour.i));
      }
      bubbleT.textContent = line;
      var gl = !tour && cap ? glossOf(cap.full) : '';
      bubbleG.textContent = gl; bubbleG.hidden = !gl;
      sayBtn.hidden = !line && !think;
      bubble.classList.toggle('is-think', !!think && !line);
      sayBtn.setAttribute('aria-label', line ? 'Luca says: ' + (cap ? cap.full : line) + (cap && cap.ask ? '. Tap to answer yes.' : '. Open Luca\u2019s menu.') : 'Luca is thinking');
      hearEl.hidden = !hear;
      hearT.textContent = state.interim ? '\u201c' + state.interim + '\u201d' : state.listen === 'hearing' ? 'Go on\u2026' : 'Listening\u2026';
      var chips = !tour && cap && cap.chips && cap.chips.length ? cap.chips : null;
      bChips.hidden = !chips;
      if (chips) bChips.innerHTML = chips.map(function (c) { return '<button type="button" class="l1-bchip" data-luca-ask="' + esc(c) + '">' + esc(c) + '</button>'; }).join('');
      bubble.classList.toggle('is-tour', !!tour);
      bubble.classList.toggle('is-hear', !!hear);
      var wasHidden = bubble.hidden;
      if (wasHidden || fresh) {
        bubble.classList.remove('is-in'); bubble.hidden = false; bubble.style.visibility = 'hidden';
        // phones: what he says about the thing he is presenting (explain this chart) always shows, docked to an edge
        // if nothing beside him is clear; idle chatter still waits for a clear spot (A-L1-PHONE-EXPLAIN)
        var presenting = phone && cap && (dirBusy() || performance.now() - workedAt < 6000);
        var s = chooseSlot(null, !!(tour || hear || think || presenting));
        if (!s) {   // a plain caption with no room: hold it (the dot on him), say it once a spot frees up
          if (cap && stripCanSay()) { sayInStrip(cap.full, cap.until - performance.now()); cap = null; clearTimeout(capTimer); bubble.hidden = true; bubble.style.visibility = ''; return; }
          pendSize = { w: bubW, h: bubH };
          if (cap) state.pending = { full: cap.full, ms: cap.until - performance.now(), until: performance.now() + Math.max(cap.until - performance.now(), 9000), ask: cap.ask, chips: cap.chips };
          cap = null; clearTimeout(capTimer);
          if (state.pending) setTimeout(makeRoom, 0);
          if (!state.open) setUnread(true);
          bubble.hidden = true; bubble.style.visibility = '';
          return;
        }
        slot = s; placeBubble(); bubble.style.visibility = '';
        void bubble.offsetWidth; bubble.classList.add('is-in');
      } else layoutBubble(true);
    }
    var hideBubbleTimer = 0;
    function hideBubbleEl() {
      if (bubble.hidden) return;
      bubble.classList.remove('is-in'); clearTimeout(hideBubbleTimer);
      hideBubbleTimer = setTimeout(function () { if (!bubble.classList.contains('is-in')) bubble.hidden = true; }, 220);
    }
    function layoutBubble(force) {   // the page changed under the card: move it, or fold a plain caption into the dot
      if (bubble.hidden || !bubble.classList.contains('is-in')) return;
      if (!bubbleOk()) { hideBubbleEl(); return; }
      var sticky = !!(state.tour || state.listen !== 'idle' || (state.busy && !replied && !cap));
      var s = chooseSlot(slot, sticky || force === true);
      if (s) { slot = s; placeBubble(); return; }
      var left = cap ? cap.until - performance.now() : 0;
      if (cap && left > 1500 && stripCanSay()) { sayInStrip(cap.full, left); cap = null; clearTimeout(capTimer); hideBubbleEl(); return; }
      state.pending = cap && left > 1500 ? { full: cap.full, ms: left, until: performance.now() + left + 3000, ask: cap.ask, chips: cap.chips } : null;
      cap = null; clearTimeout(capTimer); hideBubbleEl(); if (!state.open && state.pending) setUnread(true);
    }
    function placeBubble() {
      if (bubble.hidden || !slot) return;
      var a = anchor(); bubW = bubble.offsetWidth || bubW; bubH = bubble.offsetHeight || bubH;
      var b = slotBox(slot, a);
      bubble.style.transform = 'translate3d(' + b.l.toFixed(1) + 'px,' + b.t.toFixed(1) + 'px,0)';
      if (bubble.getAttribute('data-side') !== slot.side) bubble.setAttribute('data-side', slot.side);
      if (slot.side === 'top' || slot.side === 'dock') bubble.style.setProperty('--tail', clamp(a.cx - b.l, 20, bubW - 20).toFixed(0) + 'px');
      else bubble.style.setProperty('--tailY', clamp(a.mid - b.t, 18, bubH - 18).toFixed(0) + 'px');
    }
    function placeTail() {
      if (!state.open || phone) return;
      var pr = panel.getBoundingClientRect();
      var near = actor.x - Wd / 2 > pr.right - 30 && actor.x - Wd / 2 < pr.right + 80 && Math.abs(actor.y - floorY()) < 4;
      tailEl.classList.toggle('is-on', near);
      if (near) tailEl.style.top = clamp(actor.y - H * .74 - pr.top, 30, pr.height - 30).toFixed(0) + 'px';
    }
    sayBtn.addEventListener('click', function () {
      unlock();
      if (state.tour) return;
      var q = cap && cap.ask; hideCaption();
      if (q) ask(q, 'chip'); else menuOpen({ focus: !phone });
    });
    var workingTimer = 0;
    tourActs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tour]'); if (!b) return;
      unlock();
      var T = W.LucaTours; if (!T) return;
      var k = b.getAttribute('data-tour');
      // he takes over at once: the card stops saying "Your turn" and the bar shimmers until the next step arrives
      // (the step can take a few seconds while he walks there and does it)
      if (k !== 'doit') pendingDoit = null;
      var a = null; try { a = T.active; } catch (er) { a = null; }
      if (k === 'doit' && a && a.mode === 'guide' && !a.waitingForUser) {
        // the step is still being shown: take the press now, cut his line short, run it the moment the step waits
        pendingDoit = { id: a.id, i: +a.i, t: performance.now() };
        tourDo.classList.add('is-armed'); tourDo.setAttribute('aria-pressed', 'true');
        bubble.classList.add('is-working'); clearTimeout(workingTimer); workingTimer = setTimeout(function () { bubble.classList.remove('is-working'); }, 12000);
        try { var Vc = W.LucaVoice; if (Vc && typeof Vc.stop === 'function') Vc.stop(); } catch (er) { /* none */ }
        return;
      }
      if ((k === 'doit' || k === 'next') && state.tour && state.tour.waitingForUser) { state.tour.waitingForUser = false; renderBubble(); bubble.classList.add('is-working'); clearTimeout(workingTimer); workingTimer = setTimeout(function () { bubble.classList.remove('is-working'); }, 12000); }
      try { if (k === 'doit') T.doIt(); else if (k === 'next') T.next(); else if (k === 'stop') T.stop(); } catch (er) { console.warn(er); }
    });
    var pendingDoit = null;
    function pendingDoitCheck(s) {
      if (!pendingDoit) return;
      if (!s || s.id !== pendingDoit.id || +s.i !== pendingDoit.i || performance.now() - pendingDoit.t > 15000) { pendingDoit = null; tourDo.classList.remove('is-armed'); tourDo.removeAttribute('aria-pressed'); return; }
      if (s.waitingForUser) {
        pendingDoit = null; tourDo.classList.remove('is-armed'); tourDo.removeAttribute('aria-pressed');
        setTimeout(function () { var T = W.LucaTours; try { if (T && T.active && T.active.waitingForUser) T.doIt(); } catch (e) { /* ended */ } }, 0);
      }
    }

    // ================= conversation =================
    function ctx() {
      var G = W.GreyPage;
      return { page: G ? { option: G.option, route: G.route, params: G.params || {} } : { option: null, route: 'home', params: {} }, shell: 'luca-1' };
    }
    function save() { if (conv.length > T_MAX) conv = conv.slice(-T_MAX); SS.set(K_T, conv); }
    function saveState() { SS.set(K_STATE, { min: state.min, open: state.open || state.reopen, x: Math.round(state.compact ? state.lastFloorX || actor.x : actor.x), seen: true }); }
    function isUser(m) { return m.who === 'user' || m.who === 'me'; }
    function msgHTML(m) {
      if (isUser(m)) return '<div class="l1-msg l1-me"><div class="l1-b">' + esc(m.text) + '</div></div>';
      var b = m.html ? m.html : '<p>' + esc(m.text) + '</p>';
      var wide = /lb-(table|card|stats|split|bars)\b/.test(b);
      return '<div class="l1-msg l1-luca' + (m.event ? ' l1-event' : '') + (m.refused ? ' l1-refused' : '') + '"><div class="l1-b l1-rich' + (wide ? ' l1-wide' : '') + '">' + b + '</div></div>';
    }
    function lastLucaTurn(skipEvents) { for (var i = conv.length - 1; i >= 0; i--) if (conv[i].who === 'luca' && !(skipEvents && conv[i].event)) return conv[i]; return null; }
    function renderLog() {
      log.innerHTML = conv.map(msgHTML).join('');
      var lastLuca = lastLucaTurn(true);
      renderChips(lastLuca ? lastLuca.chips : undefined, lastLuca && lastLuca.intent);
      scrollLog(); updatePeekLine();
    }
    function scrollLog() { requestAnimationFrame(function () { log.scrollTop = log.scrollHeight; }); }
    // C4: an explicit chips: [] means no chips; care:/guard: replies get only the brain's own chips
    function chipsFor(chips, intent) {
      if (Array.isArray(chips)) return chips;
      if (/^(care|guard):/.test(String(intent || ''))) return [];
      try { return brain().suggest(ctx()) || []; } catch (e) { return []; }
    }
    function renderChips(chips, intent) {
      chips = chipsFor(chips, intent);
      chipsEl.innerHTML = chips.slice(0, 4).map(function (c) { return '<button type="button" class="l1-chip" data-luca-ask="' + esc(c) + '">' + esc(c) + '</button>'; }).join('');
      chipsEl.hidden = !chips.length;
    }
    function addMsg(m) {
      m.by = 1;
      conv.push(m); save();
      log.insertAdjacentHTML('beforeend', msgHTML(m));
      var last = log.lastElementChild; if (last && !RM) last.classList.add('l1-new');
      if (m.who === 'luca' && !m.event) renderChips(m.chips, m.intent);
      if (m.who === 'luca') updatePeekLine();
      if (last && m.who === 'luca') requestAnimationFrame(function () {
        if (last.offsetHeight > log.clientHeight - 60) log.scrollTop = Math.max(0, last.offsetTop - log.offsetTop - 12);
        else log.scrollTop = log.scrollHeight;
      });
      else scrollLog();
    }
    // the strip's line: his latest turn. A long live update ("New bid from Crescent: ... That's all 5 in. Best value:
    // Evergreen at $8,838. Accepting is yours...") shows its newest sentences, so the strip is never a step behind.
    function peekText(m) {
      var t = m ? String(m.text || '') : '';
      if (!m || !m.event || t.length <= 96) return t;
      var parts = t.match(/[^.!?]+[.!?]+(\s+|$)/g); if (!parts || parts.length < 2) return t;
      var out = ''; for (var i = parts.length - 1; i >= 0; i--) { var n = parts[i] + out; if (n.length > 110 && out) break; out = n; }
      return out.trim();
    }
    function updatePeekLine() { var m = lastLucaTurn(false); peekLine.textContent = peekText(m); }
    // desktop, folded panel, and no room for his card beside him (the page under him is all controls or the chart he
    // is explaining): the strip carries the whole line for as long as he says it, instead of one clipped line
    var sayingTimer = 0;
    function sayInStrip(text, ms) {
      peekLine.textContent = text; panel.classList.add('is-saying'); setUnread(false);
      clearTimeout(sayingTimer);
      sayingTimer = setTimeout(function hold() {
        if (talking) { sayingTimer = setTimeout(hold, 400); return; }
        panel.classList.remove('is-saying'); updatePeekLine();
      }, Math.max(2600, ms || 0));
    }
    function stripCanSay() { return !phone && state.open && state.peek && !panel.hidden; }
    var typingEl = null;
    function typing(on) {
      if (on && !typingEl) { log.insertAdjacentHTML('beforeend', '<div class="l1-msg l1-luca l1-typing" aria-hidden="true"><div class="l1-b"><i></i><i></i><i></i></div></div>'); typingEl = log.lastElementChild; scrollLog(); }
      if (!on && typingEl) { typingEl.remove(); typingEl = null; }
    }
    function announce(text) { live.textContent = ''; setTimeout(function () { live.textContent = 'Luca: ' + text; }, 30); }
    function isCard(html) { return /lb-(card|table|stats|bars|split|steps|btns|asks|actions|list)\b|<(table|ol|ul|button)\b/.test(String(html || '')); }
    function hasMotion(r) {
      return (r.actions || []).some(function (a) { return a && /^(walkTo|point|show|highlight|click|perform|go|navigate|explain|openBidList|openCart|tour|scroll|type|back)$/.test(a.type); });
    }
    // one Luca turn into the shared transcript, with his face to match
    function renderReply(r, o) {
      o = o || {};
      var intent = String(r.intent || ''), care = /^care:/.test(intent);
      var say = r.say || plain(r.html).slice(0, 180);
      var m = { who: 'luca', text: say, html: r.html || null, t: Date.now() };
      if (Array.isArray(r.chips)) m.chips = r.chips.slice();   // stored exactly as the Reply had it (C2/C4)
      if (intent) m.intent = intent;
      if (r.mood) m.mood = r.mood;
      if (o.event || r.quiet) m.event = true;
      if (r.refused) m.refused = true;
      addMsg(m);
      announce(say);
      // care: replies get a calm pose: no cheering, no sparkles
      var mood = r.mood || 'neutral';
      if (care) { mood = mood === 'concerned' || mood === 'apologetic' ? mood : 'neutral'; actor.clearGesture(); }
      actor.mood(mood, 4); tabActor.mood(mood, 4);
      if (!care && (mood === 'excited' || mood === 'proud')) burst(mood === 'excited' ? 14 : 8);
      return m;
    }
    // a line he volunteers (the brain's live lines through Luca.say): transcript, then voice and caption
    function liveLine(r) {
      if (!r || !(r.say || r.html)) return;
      var say = r.say || plain(r.html).slice(0, 180);
      renderReply(r, { event: true });
      if (tourActive() || dirBusy() || state.listen !== 'idle') return;   // the tour or a plan is talking; the line waits in the chat
      lastReply = { text: say, chips: chipsFor(r.chips, r.intent).slice(0, 3), t: performance.now() };
      speakLine(say, r.mood, r.voice);
    }
    function speakLine(text, mood, ids) {
      var Dr = W.LucaDirector;
      if (Dr && typeof Dr.speak === 'function') { try { Dr.speak(text, { mood: mood, ids: ids, interrupt: false }); return; } catch (e) { /* fall through */ } }
      ui.caption(text, { mood: mood });
    }

    // ---- asking: everything goes through the director (one ask path, contract D3) ----
    // The visitor's own line goes into the transcript at once; the director hands the words back with the reply
    // (opts.text), so a line that came from the mic, a ?ask= link or a page button is recorded there instead.
    var lastInput = null, mine2 = [], lastReply = null, hadAsk = false;
    function ask(text, via, o) {
      o = o || {};
      text = String(text || '').trim(); if (!text) return Promise.resolve(null);
      if (state.gated) { gateQueue.push({ type: 'ask', text: text, via: via, src: o.src }); return Promise.resolve(null); }
      lastInput = { via: via, src: o.src || via, t: performance.now() }; hadAsk = true;
      addMsg({ who: 'user', text: text, t: Date.now() });
      mine2.push({ text: text, t: performance.now() }); if (mine2.length > 4) mine2.shift();
      hideCaption();
      return whenDirector(4000).then(function (Dr) {
        if (Dr) { try { return Dr.ask(text, { via: via }); } catch (e) { console.warn('Luca 1: ask failed', e); } }
        var line = 'I\u2019m still getting ready. Try that again in a moment?';
        renderReply({ say: line, mood: 'apologetic', chips: [] }); showCaption(line);
        return null;
      });
    }
    function whenDirector(ms) {
      return new Promise(function (res) {
        var t0 = performance.now();
        (function check() {
          var Dr = W.LucaDirector;
          if (Dr && typeof Dr.ask === 'function') return res(Dr);
          if (performance.now() - t0 > ms) return res(null);
          setTimeout(check, 120);
        })();
      });
    }
    function noteUserTurn(text) {
      text = String(text || '').trim(); if (!text) return;
      var now = performance.now();
      for (var i = 0; i < mine2.length; i++) if (mine2[i].text === text && now - mine2[i].t < 30000) { mine2.splice(i, 1); return; }   // already in
      addMsg({ who: 'user', text: text, t: Date.now() });
    }
    function viaDirector() { return registered === 'director'; }

    // ================= the director's ui =================
    var ui = {
      // reply: a Luca turn. o = {via, text, depth, stale, event}
      reply: function (r, o) {
        o = o || {};
        if (!r) return;
        if (state.gated) { gateQueue.push({ type: 'reply', r: r, o: o }); return; }
        noteGloss(r.say, r.gloss);
        if (o.via !== 'event' && o.via !== 'greet' && !o.depth) { noteUserTurn(o.text); hadAsk = true; }
        replied = true; repliedAt = performance.now();
        var say = r.say || (r.html ? plain(r.html).slice(0, 180) : '');
        if (!say && !r.html) { renderBubble(); return; }   // a page command with nothing to say: the plan speaks for itself
        typing(false);
        var event = o.via === 'event' || o.via === 'greet';
        renderReply(r, { event: o.via === 'event' });
        if (o.stale) return;   // an older question's answer: the transcript keeps it, nothing more
        // a new turn from the visitor: the line he was in the middle of (the greeting, an earlier answer) is over, so its
        // card does not pop back up beside him while he walks off on the new errand; the new line follows in a moment
        if (!event && !o.depth) {
          var hadCap = !!cap || !!state.pending;
          clearTimeout(capTimer); cap = null; state.pending = null;
          clearTimeout(sayingTimer); panel.classList.remove('is-saying');
          if (hadCap) renderBubble();
        }
        if (!event && state.menu) menuClose();
        // the panel opens for a card (a table, a pick, buttons), or when the visitor was typing in it
        var typed = lastInput && lastInput.src === 'panel' && performance.now() - lastInput.t < 60000;
        // C-05: a card that comes with an errand (he walks to a chart, a vendor, the checkout and talks about it) opens
        // folded to its strip (a phone's sheet too), so what he presents stays in view; the card waits one tap away (the strip
        // says so). A card with nothing to show on the page (a comparison table, a pick) opens in full as before.
        if (!event && !state.open && (typed || isCard(r.html)) && !state.compact) open({ silent: true, fromReply: true, noWalk: hasMotion(r), fold: !typed && hasMotion(r) });
        else if (!event && state.open && state.peek && typed && !hasMotion(r) && !routeIsBid()) setPeek(false);
        lastReply = { text: say, chips: o.via === 'event' ? null : chipsFor(r.chips, r.intent).slice(0, 3), t: performance.now() };
        // the director speaks the line and draws it with ui.caption; without it, show it here
        if (!viaDirector()) showCaption(say, 0, { chips: lastReply.chips });
      },
      // caption: the speech bubble. o = {mood, ms, ids, of: 'reply' | 'ack' | 'result' | 'event' | 'tip' | 'tour' | 'menu' | null}
      caption: function (text, o) {
        o = o || {};
        text = String(text || '').trim(); if (!text) return;
        if (state.gated) return;   // behind the gate he is silent and hidden; the reply waits in the transcript
        if (o.of === 'menu') return;   // the quick menu's own greeting: the menu shows it
        noteGloss(text, o.gloss);
        var chips = null;
        if (lastReply && lastReply.text === text && performance.now() - lastReply.t < 4000) { chips = lastReply.chips; lastReply = null; }
        if (o.mood && !state.tour) { actor.mood(o.mood, 3); tabActor.mood(o.mood, 3); }
        if (!W.LucaVoice) { var tt = clamp(text.length * .045, .8, 5); actor.talk(tt); tabActor.talk(tt); }
        // a line of his own that no Reply carried (the agent's "This one's yours to tap.", a result): into the
        // transcript too, so the open panel and the folded strip say it, not the errand before it. A muted visitor
        // reads the reason there. (Tour lines live on the tour card; replies, events and tips are already logged.)
        if ((o.of == null || o.of === 'result') && !state.tour && !tourActive()) {
          var lt = lastLucaTurn(false);
          if (!lt || lt.text !== text || Date.now() - (lt.t || 0) > 15000) addMsg({ who: 'luca', text: text, event: true, t: Date.now() });
        }
        showCaption(text, 0, { chips: chips, speechMs: o.ms, of: o.of || null });
      },
      // round 3: drop the bubble when it still shows a line of this kind (the director: 'event' on a page change or expiry)
      clear: function (of) { if (cap && (!of || cap.of === of)) hideCaption(); },
      menu: function (on) { if (on === false) menuClose(); else menuOpen({ focus: !phone, voice: true }); },
      listening: function (s) {
        s = s || {};
        var stt = s.state || 'idle';
        if (stt === 'heard') stt = 'idle';
        var on = stt === 'listening' || stt === 'hearing';
        if (s.interim != null) state.interim = String(s.interim || '');
        if (!on) state.interim = '';
        var was = state.listen;
        state.listen = on ? stt : 'idle';
        root.classList.toggle('is-listening', on); root.classList.toggle('is-hearing', stt === 'hearing');
        if (on) {
          if (actor.gest && actor.gest.name === 'listen') actor.gest.o.hearing = stt === 'hearing';
          else if (!state.hang && !airborne() && actor.mode !== 'walk') { actor.gesture('listen', { hearing: stt === 'hearing' }); actor.mood('happy', 6); }
          if (cap && !state.tour) { clearTimeout(capTimer); cap = null; }
          clearTimeout(returnTimer);
        } else if (was !== 'idle') actor.clearGesture('listen');
        if (stt === 'error') showCaption(s.error === 'not-allowed' || s.error === 'denied' ? 'I can\u2019t hear you: the mic is blocked. Type it instead?' : 'I didn\u2019t catch that. Try again, or type it.', 3600);
        syncTalk();
        renderBubble();
        attentive();
      },
      // tour: {id, title (the tour), step (this step's title), i, total, say, mode, waitingForUser, voice} | null
      tour: function (s) {
        if (!s) {
          pendingDoit = null; tourDo.classList.remove('is-armed'); tourDo.removeAttribute('aria-pressed');
          var was = state.tour; state.tour = null; tourLine = ''; bubble.classList.remove('is-working');
          renderBubble();
          if (was) scheduleReturn(3500);
          return;
        }
        var same = state.tour && state.tour.id === s.id && state.tour.i === +s.i;
        if (!pendingDoit) bubble.classList.remove('is-working');
        var keepLine = same && state.tour.waitingForUser === !!s.waitingForUser;
        state.tour = { id: s.id, title: s.title || '', step: s.step || '', i: +s.i || 0, total: +s.total || 1, say: s.say || '', mode: s.mode || 'show', waitingForUser: !!s.waitingForUser };
        if (!keepLine) tourLine = '';
        if (state.menu) menuClose();
        clearTimeout(returnTimer); cap = null; clearTimeout(capTimer);
        renderBubble(!same);
        if (!same && !RM) { bubble.classList.remove('is-step'); void bubble.offsetWidth; bubble.classList.add('is-step'); }
        pendingDoitCheck(s);
      },
      busy: function (on) {
        on = !!on;
        if (on === state.busy) return;
        state.busy = on;
        root.classList.toggle('is-busy', on);
        // the director is busy while it asks the brain and again while it runs the plan; dots only for the first
        if (on) { replied = performance.now() - repliedAt < 250; thinkAt = performance.now(); }
        typing(on && !replied && state.open && !state.peek);
        mForm.classList.toggle('is-busy', on && !replied); form.classList.toggle('is-busy', on && !replied);
        if (on) { if (!talking) { actor.mood('thinking', 2.5); tabActor.mood('thinking', 2.5); } setTimeout(function () { if (state.busy && !replied) renderBubble(); }, 280); }
        else { typing(false); if (actor.moodName === 'thinking') { actor.mood('neutral', .1); tabActor.mood('neutral', .1); } }
        renderBubble();
      },
      // the agent's "hide": he tucks into his small size out of the way
      hide: function () { minimize(); }
    };

    // ================= the quick menu =================
    function dirMenu() {
      var m = null;
      try { m = W.LucaDirector && typeof W.LucaDirector.menu === 'function' ? W.LucaDirector.menu() : null; } catch (e) { m = null; }
      if (m) return m;
      var chips = []; try { chips = (brain().suggest(ctx()) || []).map(function (c) { return { label: c, ask: c }; }); } catch (e) { chips = []; }
      var tours = []; try { tours = W.LucaTours ? W.LucaTours.list(ctx()) : []; } catch (e) { tours = []; }
      return { tip: null, chips: chips, tours: tours, voice: voiceOn(), follow: followOn(), mic: micOk(), listening: state.listen !== 'idle' };
    }
    var TIPS = {
      home: 'Tell me what you need. I\u2019ll walk you there and do the clicking.',
      vendors: 'Every vendor here is ranked by Grey Score. Ask me who\u2019s best for anything.',
      vendor: 'I can check this vendor\u2019s lab reports, prices and shipping for you.',
      compound: 'Want the cheapest tested listing? Just ask.',
      intelligence: 'Point me at any chart and I\u2019ll explain it.',
      bid: 'Bids land here live. I\u2019ll tell you which is the best value.'
    };
    function routeNow() { return (W.GreyPage && W.GreyPage.route) || 'home'; }
    var menuPrompt = null, menuSaidAt = 0;
    function buildMenu() {
      var m = dirMenu();
      menuPrompt = m.prompt && m.prompt.text ? m.prompt : { id: 'agent.menu', text: 'How may I help?' };
      mName.textContent = menuPrompt.text;
      mTip.textContent = m.tip || TIPS[routeNow()] || TIPS.home;
      if (m.placeholder) mIn.setAttribute('placeholder', m.placeholder);
      if (m.micHint) mTalk.title = m.micHint;
      var chips = (m.chips || []).filter(Boolean).slice(0, 5);
      if (chips.length < 3) chipsFor(undefined, '').forEach(function (c) { if (chips.length < 4 && !chips.some(function (x) { return (x.ask || x.label || x) === c; })) chips.push({ label: c, ask: c }); });
      mChips.innerHTML = chips.map(function (c) {
        var l = typeof c === 'string' ? c : c.label, q = typeof c === 'string' ? c : (c.ask || c.label);
        return '<button type="button" class="l1-chip" data-m-ask="' + esc(q) + '">' + esc(l) + '</button>';
      }).join('');
      var tours = (m.tours || []).slice(0, phone ? 2 : 3);
      mTourSec.hidden = !tours.length;
      mTours.innerHTML = tours.map(function (t) {
        return '<div class="l1-m-tour"><span class="l1-m-tour-t">' + esc(t.title) + '</span><span class="l1-m-tour-b">' +
          '<button type="button" class="l1-m-tbtn" data-m-tour="' + esc(t.id) + '" data-mode="show" aria-label="Show me: ' + esc(t.title) + '">' + ICON.play + 'Show me</button>' +
          '<button type="button" class="l1-m-tbtn l1-m-tbtn--g" data-m-tour="' + esc(t.id) + '" data-mode="guide" aria-label="Guide me: ' + esc(t.title) + '">Guide me</button></span></div>';
      }).join('');
      mTalk.hidden = m.mic === false || !micOk();
      setSwitch('voice', m.voice != null ? !!m.voice : voiceOn()); setSwitch('follow', m.follow != null ? !!m.follow : followOn());
      syncTalk();
    }
    function menuOpen(o) {
      o = o || {};
      if (state.gated) { gateQueue.push({ type: 'menu' }); return; }
      if (state.away) return;
      buildMenu();
      if (!state.menu) {
        state.menu = true; menuEl.hidden = false; root.classList.add('is-menu');
        charEl.setAttribute('aria-expanded', 'true'); tabEl.setAttribute('aria-expanded', 'true');
        if (cap) { state.pending = null; cap = null; clearTimeout(capTimer); }
        renderBubble(); setUnread(false);
        placeMenu();
        requestAnimationFrame(function () { menuEl.classList.add('is-in'); placeMenu(); });
        attentive();
        clearTimeout(returnTimer);
        if (actor.mode === 'idle' && !state.hang && state.listen === 'idle') { actor.gesture('present', { dur: 1 }); actor.mood('happy', 2.4); }
        // "How may I help?": said (or mimed, with the voice off) when the visitor opens the menu, at most every 20 s
        var Dr = W.LucaDirector;
        if (o.voice && menuPrompt && viaDirector() && !talking && !state.busy && state.listen === 'idle' && performance.now() - menuSaidAt > 20000) {
          menuSaidAt = performance.now();
          try { Dr.speak(menuPrompt.text, { ids: [menuPrompt.id], mood: 'happy', of: 'menu', interrupt: false }); } catch (e) { /* voice busy */ }
        }
      }
      if (o.focus) setTimeout(function () { try { mIn.focus({ preventScroll: true }); } catch (e) { /* gone */ } }, 80);
    }
    function menuClose(o) {
      if (!state.menu) return;
      state.menu = false; menuEl.classList.remove('is-in'); root.classList.remove('is-menu');
      charEl.setAttribute('aria-expanded', 'false'); tabEl.setAttribute('aria-expanded', 'false');
      var refocus = o && o.focus && menuEl.contains(D.activeElement);
      setTimeout(function () { if (!state.menu) menuEl.hidden = true; }, 220);
      if (refocus) (state.compact ? tabEl : charEl).focus({ preventScroll: true });
      attentive();
      renderBubble();
    }
    function toggleMenu(o) { if (state.menu) menuClose({ focus: true }); else menuOpen(o); }
    function placeMenu() {
      if (!state.menu) return;
      menuEl.style.maxHeight = ''; menuEl.style.overflowY = '';
      var w = menuEl.offsetWidth || 344, h = menuEl.offsetHeight || 380, a = anchor(), x, y, side = 'top';
      var feet = a.feet != null ? a.feet : a.tab ? a.top + (tabBox ? tabBox.s : 56) : a.mid + 20;
      x = clamp(a.cx - w * (a.cx > V.l + V.w / 2 ? .78 : .22), V.l + 10, V.r - w - 10);
      y = a.top - h - 14;
      if (y < V.t + 10) {   // not enough room above him: beside him, else below him; never over him (he is the point)
        y = clamp(a.mid - h * .6, V.t + 10, V.b - h - 10);
        if (a.l - w - 14 >= V.l + 8) { x = a.l - w - 14; side = 'left'; }
        else if (a.r + w + 14 <= V.r - 8) { x = a.r + 14; side = 'right'; }
        else if (feet + 12 + h <= V.b - 10) { y = feet + 12; side = 'bottom'; }
        else {
          // a short screen: the larger room above or below him, and the menu scrolls inside it
          var up = a.top - 14 - (V.t + 10), down = V.b - 10 - (feet + 12);
          var room = Math.max(up, down, 220);
          menuEl.style.maxHeight = room + 'px'; menuEl.style.overflowY = 'auto';
          h = Math.min(h, room);
          if (up >= down) { y = Math.max(V.t + 10, a.top - 14 - h); side = 'top'; }
          else { y = Math.min(feet + 12, V.b - 10 - h); side = 'bottom'; }
        }
      }
      menuEl.style.transform = 'translate3d(' + x.toFixed(0) + 'px,' + y.toFixed(0) + 'px,0)';
      menuEl.setAttribute('data-side', side);
      menuEl.style.setProperty('--mx', clamp(a.cx - x, 24, w - 24).toFixed(0) + 'px');
      menuEl.style.setProperty('--my', clamp(a.mid - y, 24, h - 24).toFixed(0) + 'px');
    }
    function setSwitch(k, on) { var b = menuEl.querySelector('[data-sw="' + k + '"]'); if (b) { b.setAttribute('aria-checked', on ? 'true' : 'false'); b.classList.toggle('is-on', !!on); } if (k === 'voice') { voiceBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); voiceBtn.classList.toggle('is-on', !!on); } }
    function syncTalk() {
      var on = state.listen !== 'idle';
      mTalk.classList.toggle('is-on', on); mTalk.setAttribute('aria-pressed', on ? 'true' : 'false');
      micBtn.classList.toggle('is-on', on); micBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      mTalkS.textContent = on ? (state.interim ? '\u201c' + state.interim + '\u201d' : state.listen === 'hearing' ? 'Go on\u2026' : 'Listening\u2026 say what you need') : 'Say what you need. I\u2019ll do the clicking.';
      menuEl.classList.toggle('is-listening', on);
    }
    function micOk() { var Vc = W.LucaVoice; return !!(Vc && Vc.supported && Vc.supported.stt); }
    function voiceOn() { try { var Dr = W.LucaDirector; if (Dr && Dr.state && Dr.state.voice != null) return !!Dr.state.voice; var Vc = W.LucaVoice; return !!(Vc && Vc.enabled); } catch (e) { return false; } }
    function followOn() { try { var Dr = W.LucaDirector; if (Dr && Dr.state && Dr.state.follow != null) return !!Dr.state.follow; var A = W.LucaAgent; return !!(A && A.follow); } catch (e) { return false; } }
    function setVoice(on) {
      unlock();
      var Dr = W.LucaDirector;
      try { if (Dr && Dr.setVoice) Dr.setVoice(on); else if (W.LucaVoice) W.LucaVoice.enabled = on; } catch (e) { /* ignore */ }
      setSwitch('voice', on);
    }
    function setFollow(on) {
      var Dr = W.LucaDirector;
      try { if (Dr && Dr.setFollow) Dr.setFollow(on); else if (W.LucaAgent) W.LucaAgent.follow = on; } catch (e) { /* ignore */ }
      setSwitch('follow', on);
    }
    function listen(mode) {
      unlock();
      var Dr = W.LucaDirector;
      try { if (Dr && Dr.listen) Dr.listen(mode); else if (W.LucaVoice && W.LucaVoice.listen) W.LucaVoice.listen(mode); } catch (e) { console.warn(e); }
    }
    function talkClick() { listen(state.listen !== 'idle' ? 'off' : 'once'); }
    function startTour(id, mode) {
      unlock();
      var Dr = W.LucaDirector;
      try {
        if (Dr && typeof Dr.run === 'function') Dr.run([{ type: 'tour', id: id, mode: mode }]);
        else if (W.LucaTours) W.LucaTours.start(id, { mode: mode });
      } catch (e) { console.warn(e); }
    }
    function unlock() { try { if (W.LucaVoice && W.LucaVoice.unlock) W.LucaVoice.unlock(); } catch (e) { /* no voice */ } }
    function attentive() { try { if (W.LucaVoice) W.LucaVoice.attentive = !!(state.menu || state.open); } catch (e) { /* no voice */ } }
    menuEl.addEventListener('click', function (e) {
      var t = e.target;
      var c = t.closest('[data-m-ask]'); if (c) { unlock(); var q = c.getAttribute('data-m-ask'); menuClose(); ask(q, 'chip'); return; }
      var tr = t.closest('[data-m-tour]'); if (tr) { menuClose(); startTour(tr.getAttribute('data-m-tour'), tr.getAttribute('data-mode') || 'show'); return; }
      var sw = t.closest('[data-sw]'); if (sw) { var on = sw.getAttribute('aria-checked') !== 'true'; if (sw.getAttribute('data-sw') === 'voice') setVoice(on); else setFollow(on); return; }
      if (t.closest('.l1-m-talk')) { talkClick(); return; }
      if (t.closest('.l1-m-chat')) { unlock(); menuClose(); open(); return; }
      if (t.closest('.l1-m-x')) { menuClose({ focus: true }); }
    });
    mForm.addEventListener('submit', function (e) {
      e.preventDefault(); unlock();
      var v = mIn.value.trim(); if (!v) { mIn.focus(); return; }
      mIn.value = ''; menuClose();
      ask(v, 'menu', { src: 'menu' });
    });
    D.addEventListener('pointerdown', function (e) {   // a click elsewhere closes the menu
      if (!state.menu) return;
      var t = e.target;
      if (t && t.nodeType === 1 && (menuEl.contains(t) || charEl.contains(t) || tabEl.contains(t))) return;
      menuClose();
    }, true);

    // ================= open / close the chat panel =================
    var lastFocus = null;
    function blockKey() { return avoidRects().filter(function (r) { return r.kind !== 'switcher' && r.overlay; }).map(function (r) { return r.el ? (r.el.id || r.el.className || r.el.tagName) : r.kind; }).join('|'); }
    function open(o) {
      o = o || {};
      if (state.gated) { gateQueue.push({ type: 'open' }); return; }
      if (!o.auto) { state.reopen = false; state.userBlockKey = blockKey(); }
      if (state.menu) menuClose();
      if (state.open) { if (!o.silent) input.focus({ preventScroll: true }); return; }
      if (state.away && !o.auto) setAway(false);
      state.open = true; state.min = false; setUnread(false); state.pending = null; saveState();
      lastFocus = D.activeElement && D.activeElement !== D.body ? D.activeElement : null;
      root.classList.add('is-open');
      panel.hidden = false; requestAnimationFrame(function () { panel.classList.add('is-in'); });
      if (phone) { cap = null; renderBubble(); }
      dockPanel(); measure(); if (state.compact) placeTab();
      if (!conv.length) greet(); else renderLog();
      if (wantPeek() && (o.auto || o.silent)) setPeek(true, true);
      else if (o.fold) { setPeek(true, true); state.foldHold = true; }
      attentive();
      // go stand beside the panel (or on the sheet's top edge on phones), unless a plan is about to move him
      if (!o.noWalk && !state.busyActions && !state.compact && !dirBusy()) {
        motionToken++;
        setTimeout(function () {
          if (state.busyActions || dirBusy() || (phone && !state.peek)) return;
          invalidateZones();
          var sp = findRest({ x: homeX(), y: floorY() });
          if (sp) restTo(sp); else setCompact(true);
        }, phone ? 260 : 60);
      }
      setTimeout(function () { if (o.auto) return; if (!o.silent && !phone && !state.peek) input.focus({ preventScroll: true }); else if (!o.silent) panel.focus({ preventScroll: true }); }, 60);
      layoutSoon(300);
    }
    function close(o) {
      o = o || {};
      if (!state.open) return;
      if (!o.auto) state.reopen = false;
      state.open = false; setPeek(false); saveState();
      root.classList.remove('is-open');
      panel.classList.remove('is-in'); tailEl.classList.remove('is-on');
      setTimeout(function () { if (!state.open) { panel.hidden = true; measure(); dockPanel(); if (state.compact) placeTab(); } }, 240);
      if (!o.noFocus && panel.contains(D.activeElement)) (state.compact ? tabEl : charEl).focus({ preventScroll: true });
      measure(); dockPanel(); attentive();
    }
    function toggle() { if (state.open) close(); else open(); }
    function routeIsBid() { var G = W.GreyPage; return !!(G && G.route === 'bid'); }
    function wantPeek() { return !!(state.open && routeIsBid() && !state.userExpanded); }
    // peek: the panel folds to its header strip, which shows his latest line (bid board, or a target under the panel)
    function setPeek(on, auto) {
      state.autoPeek = !!(on && auto);
      if (!on) state.foldHold = false;
      peekAt = null;
      if (state.peek === on) return;
      state.peek = on; panel.classList.toggle('is-peek', on); root.classList.toggle('l1-peeking', on);
      if (!on) { clearTimeout(sayingTimer); panel.classList.remove('is-saying'); }
      updatePeekLine(); measure(); dockPanel();
      if (on && phone && state.open && !state.perch && !state.hang && !state.drag && actor.mode !== 'carried') {
        if (actor.mode === 'hop' || actor.mode === 'fall' || actor.mode === 'land') actor.cancel();
        actor.y = floorY(); place();
      }
      if (!on) { scrollLog(); typing(state.busy); }
      invalidateZones();
    }
    function expand() { state.userExpanded = true; setPeek(false); input.focus({ preventScroll: true }); }
    function minimize() {
      close({ noFocus: true }); menuClose(); hideCaption(); state.min = true; saveState(); measure();
      invalidateZones(); goHome(); (state.compact ? tabEl : charEl).focus({ preventScroll: true });
    }
    function greet() {
      var Dr = W.LucaDirector;
      if (viaDirector() && typeof Dr.greet === 'function') { Dr.greet(); return; }
      var r = null;
      try { r = brain().greet(ctx()); } catch (e) { r = null; }
      Promise.resolve(r).then(function (g) { g = g || STUB.greet(); renderReply(g); speakLine(g.say, g.mood, g.voice); });
    }
    function clearChat() {
      conv = []; save(); try { brain().reset(); } catch (e) { /* ignore */ }
      log.innerHTML = ''; greet(); input.focus({ preventScroll: true });
    }

    // ---- celebration sparkles ----
    function burst(n) {
      if (RM || state.compact) return;
      var cx = actor.x, cy = actor.y - H * .62, html = '';
      for (var i = 0; i < (n || 12); i++) {
        var a = (i / n) * Math.PI * 2 + rnd(-.2, .2), d = rnd(.45, .9) * H * .62;
        html += '<i style="left:' + cx.toFixed(0) + 'px;top:' + cy.toFixed(0) + 'px;--dx:' + (Math.cos(a) * d).toFixed(0) + 'px;--dy:' + (Math.sin(a) * d - H * .1).toFixed(0) + 'px;--d:' + rnd(0, .12).toFixed(2) + 's;--s:' + rnd(.6, 1.2).toFixed(2) + '"></i>';
      }
      burstEl.innerHTML = html; burstEl.classList.remove('is-on'); void burstEl.offsetWidth; burstEl.classList.add('is-on');
    }
    function celebrate() {
      actor.mood('excited', 3); burst(18);
      if (state.hang) return;
      actor.gesture('cheer', { dur: 1.8 });
      if (!RM && actor.mode === 'idle' && !state.perch && !state.busyActions) actor.hopTo(actor.x, function () { return floorY(); }, { h: H * .3 });
    }

    // ---- Grey events ----
    function bagCount() {
      if (!Grey) return 0;
      try { var won = 0; (Grey.bids.all() || []).forEach(function (r) { if (r.order || r.status === 'accepted') won++; }); return Grey.bidList.count() + Grey.cart.items().length + won; }
      catch (e) { return 0; }
    }
    function updateBag(animate) {
      var n = bagCount(), before = actor.bagCount;
      actor.setBag(n); tabActor.setBag(n);
      if (animate && n > before && actor.mode === 'idle' && !actor.gest && !state.hang) { actor.gesture('checkBag'); actor.mood('happy', 1.8); }
    }
    // the director narrates Grey events (brain.onEvent -> ui.reply via 'event' + speech); the shell keeps the body's part:
    // the bag he carries, the cheer when a bid is accepted, and the panel folding to its strip on the bid board
    function bidEvent(evt) {
      if (state.gated) return;
      if (evt === 'bid:request') state.userExpanded = false;
      if (wantPeek() && !state.peek) setPeek(true, true);
    }
    if (Grey && Grey.on) {
      ['bidlist:change', 'cart:change'].forEach(function (e) { Grey.on(e, function () { updateBag(true); }); });
      ['bid:request', 'bid:new', 'bid:revised'].forEach(function (e) { Grey.on(e, function () { bidEvent(e); }); });
      Grey.on('bid:accepted', function () { if (!state.gated) celebrate(); updateBag(false); });
      Grey.on('page:change', onRoute);
      Grey.on('gate:accepted', function () { ungate(); });
    }
    function onRoute() {
      root.classList.toggle('l1-dark', isDark());
      if (state.perch) dismount();
      if (state.hang && !state.busyActions) letGo();
      clearHighlight(); invalidateZones(); layoutSoon(350);
      if (state.menu) buildMenu();
      if (state.open) { if (routeIsBid()) { if (!state.userExpanded) setPeek(true, true); } else { state.userExpanded = false; if (state.autoPeek && !state.foldHold) setPeek(false); } }
      if (state.open && !state.busy) { var lastLuca = lastLucaTurn(true); if (!lastLuca || (!Array.isArray(lastLuca.chips) && !/^(care|guard):/.test(String(lastLuca.intent || '')))) renderChips(undefined, lastLuca && lastLuca.intent); }
      if (RM || state.busyActions || state.drag || state.open || state.min || state.compact || state.gated || followOn() || dirBusy() || tourActive()) return;
      // follow mode is off: he strolls along to the new page
      var z = zone(), x = actor.x + (actor.x > (z[0] + z[1]) / 2 ? -1 : 1) * rnd(90, 200);
      setTimeout(function () {
        if (state.busyActions || actor.mode !== 'idle' || state.compact || dirBusy()) return;
        var sp = findRest({ x: clamp(x, z[0], z[1]), y: floorY() });
        if (sp) restTo(sp); else setCompact(true);
      }, 450);
    }
    addEventListener('hashchange', function () { if (!W.GreyPage) onRoute(); });

    // scrolling: the phone caption gets out of the way; the layout re-checks
    var lastScrollLayout = 0;
    addEventListener('scroll', function () {
      var now = performance.now();
      lastScrollAt = now / 1000;
      if (now - lastScrollLayout > 160) { lastScrollLayout = now; layoutSoon(180); }
    }, { passive: true });
    function userMoved() { if (phone && cap && !state.tour) hideCaption(); }
    addEventListener('touchmove', userMoved, { passive: true });
    addEventListener('wheel', function () { if (phone) userMoved(); }, { passive: true });

    // ---- pointer: look, click, drag & drop ----
    addEventListener('pointermove', function (e) { state.mx = e.clientX; state.my = e.clientY; state.lastPointer = performance.now() / 1000; }, { passive: true });
    charEl.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      state.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, t0: performance.now() };
      try { charEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    charEl.addEventListener('pointermove', function (e) {
      var d = state.drag; if (!d || d.id !== e.pointerId) return;
      if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 7) {
        d.moved = true; motionToken++;
        try { if (W.LucaAgent && W.LucaAgent.busy && !tourActive()) W.LucaAgent.cancel(); } catch (er) { /* agent busy */ }
        if (state.perch) state.perch = null;
        if (state.hang) { state.hang = null; if (actor.mode === 'hang') actor.mode = 'idle'; }
        menuClose(); hideCaption(); root.classList.add('is-dragging');
        if (state.open && phone) close({ noFocus: true });
      }
      if (d.moved) {
        var grab = 160 * (H / 320);
        actor.carry(clamp(e.clientX, V.l + Wd / 2, V.r - Wd / 2), clamp(e.clientY + grab, V.t + H * .9, V.b + grab * .2));
        e.preventDefault();
      }
    });
    function endDrag(e) {
      var d = state.drag; if (!d || (e && d.id !== e.pointerId)) return;
      state.drag = null; root.classList.remove('is-dragging');
      if (!d.moved) return;   // a click: handled by the click event
      charEl.__suppressClick = true; setTimeout(function () { charEl.__suppressClick = false; }, 60);
      drop(e && e.type !== 'lostpointercapture' && e.clientX ? e.clientX : null, e && e.clientY ? e.clientY : null);
    }
    charEl.addEventListener('pointerup', endDrag);
    charEl.addEventListener('pointercancel', endDrag);
    charEl.addEventListener('lostpointercapture', endDrag);
    charEl.addEventListener('click', function (e) {
      if (charEl.__suppressClick) { e.preventDefault(); return; }
      unlock();
      toggleMenu({ focus: !phone || e.detail === 0, voice: true });
    });
    tabEl.addEventListener('click', function (e) { unlock(); toggleMenu({ focus: !phone || e.detail === 0, voice: true }); });

    // dropped: fall, and land on the card under him if there is one
    function cardUnder(x, y) {
      var best = null, bestTop = 1e9;
      D.querySelectorAll('[data-luca]').forEach(function (el) {
        if (root.contains(el) || el.id === 'grey-switcher-host' || isFixed(el)) return;
        var k = el.getAttribute('data-luca'); if (!/^(vendor|listing|compound|score|heatmap|bidboard|bid|signals|rankings|rising|checkout):?/.test(k)) return;
        var r = el.getBoundingClientRect();
        if (r.width < 70 || x < r.left + 8 || x > r.right - 8) return;
        if (r.top >= y - 4 && r.top < bestTop && r.top - H > 4 && r.top < floorY() - 30) { bestTop = r.top; best = el; }
      });
      return best;
    }
    function cardAt(x, y) {   // the smallest vendor / listing / compound card under a point (L1-09)
      var best = null, area = 1e12;
      D.querySelectorAll('[data-luca^="vendor:"],[data-luca^="listing:"],[data-luca^="compound:"]').forEach(function (el) {
        if (root.contains(el) || isFixed(el) || !visible(el)) return;
        var r = el.getBoundingClientRect(); if (r.width < 60 || r.height < 24) return;
        if (x < r.left || x > r.right || y < r.top || y > r.bottom) return;
        var a = r.width * r.height; if (a < area) { area = a; best = el; }
      });
      return best;
    }
    function perchSpot(el, x) {   // a spot on el's top edge where he covers nothing important, or null
      var r = el.getBoundingClientRect();
      if (r.width < 80 || r.top - H < Math.max(V.t, headerBottom()) + 4 || r.top > floorY() - 30) return null;
      var m = Math.max(Wd * .55, 26), rs = noGo(true), cands = [x, r.left + r.width / 2, r.right - m, r.left + m];
      for (var i = 0; i < cands.length; i++) {
        var c = clamp(cands[i], Math.max(minX(), r.left + m * .6), Math.min(maxX(), r.right - m * .6));
        if (bodyClear(c, r.top, rs) && costAt(c, r.top) < 100) return c;
      }
      return null;
    }
    function offerCheck(el, delay) {
      var q = dropQuestion(el.getAttribute('data-luca')); if (!q) return;
      setTimeout(function () {
        if (state.open || state.drag || state.menu) return;
        highlight(el, 1800); actor.lookAt(el.getBoundingClientRect().left + 40, el.getBoundingClientRect().top + 30, 1.4);
        actor.mood('happy', 2.5); actor.talk(1.2);
        showCaption(q.say, 7000, { ask: q.ask });
      }, delay || 600);
      scheduleReturn(9500);
    }
    function drop(px, py) {
      var onto = (px != null ? cardAt(px, py) : null) || cardAt(actor.x, actor.y - H * .45);
      if (onto) {   // released over a card's face: hop onto its top edge (or land beside it) and offer to check it
        var spot = perchSpot(onto, actor.x);
        if (spot != null) {
          var top = function () { return onto.getBoundingClientRect().top; };
          (RM ? fadeMove(spot, top) : actor.hopTo(spot, top, { h: H * .22 })).then(function () {
            if (!onto.isConnected) return;
            var r = onto.getBoundingClientRect();
            state.perch = { el: onto, offX: actor.x - r.left, since: performance.now() };
            actor.face(r.left + r.width / 2 < actor.x ? -1 : 1);
            actor.gesture('point', { dx: -.66, dy: .75, dur: 1.8 });
            offerCheck(onto, 350); saveState();
          });
          return;
        }
        actor.fall(floorFn, { lo: minX(), hi: maxX() }).then(function () { offerCheck(onto, 500); layoutSoon(60); saveState(); });
        return;
      }
      var el = cardUnder(actor.x, actor.y);
      var fFn = function (x) {
        if (el && el.isConnected) { var r = el.getBoundingClientRect(); if (x > r.left && x < r.right) return r.top; }
        return floorY();
      };
      actor.fall(fFn, { lo: minX(), hi: maxX() }).then(function () {
        if (el && el.isConnected && Math.abs(actor.y - el.getBoundingClientRect().top) < 3) {
          var r = el.getBoundingClientRect();
          state.perch = { el: el, offX: actor.x - r.left, since: performance.now() };
          offerCheck(el, 700);
        } else {
          layoutSoon(60); scheduleReturn(2500);
          if (Math.random() < .35) setTimeout(function () { showCaption(['Whoa. Thanks for the lift.', 'Smooth landing.', 'I\u2019ll take the stairs next time.'][Math.floor(Math.random() * 3)], 2600); }, 650);
        }
        saveState();
      });
    }
    function dropQuestion(k) {
      if (!Grey || !k) return null;
      var parts = k.split(':'), kind = parts[0], id = parts.slice(1).join(':');
      if (kind === 'vendor') { var v = Grey.vendor(id); if (v) return { say: 'Want me to check ' + v.name + '?', ask: 'Is ' + v.name + ' legit?' }; }
      if (kind === 'compound') { var c = Grey.compound(id); if (c) return { say: 'Want my read on ' + c.name + '?', ask: 'Tell me about ' + c.name }; }
      if (kind === 'listing') { var l = Grey.listing(id); if (l) return { say: 'Want me to check this one? ' + l.compound + ' ' + l.size + ' from ' + l.vendor + '.', ask: 'Tell me about this listing: ' + l.compound + ' ' + l.size + ' from ' + l.vendor }; }
      if (kind === 'score') { var sv = Grey.vendor(id); if (sv) return { say: 'Want me to explain ' + sv.name + '\u2019s Grey Score?', ask: 'Explain ' + sv.name + '\u2019s Grey Score' }; }
      return null;
    }

    // ---- clicks: his own chips ([data-luca-ask] inside his UI) and reply-card buttons ([data-luca-act]). The page's own
    // "Ask Luca" buttons go to the director directly (it skips anything inside [data-luca-ui]). ----
    D.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target : null; if (!t) return;
      var actEl = t.closest('[data-luca-act]');
      if (actEl && root.contains(actEl)) {
        e.preventDefault(); unlock();
        var a = null; try { a = JSON.parse(actEl.getAttribute('data-luca-act')); } catch (err) { a = null; }
        if (a) {
          actEl.classList.add('is-done');
          var Dr = W.LucaDirector;
          if (Dr && typeof Dr.run === 'function') { try { Dr.run([a]); } catch (er) { console.warn(er); } }
        }
        return;
      }
      var askEl = t.closest('[data-luca-ask]');
      if (askEl) {
        var q = askEl.getAttribute('data-luca-ask');
        if (!q) return;
        if (askEl.tagName === 'A') e.preventDefault();
        if (!root.contains(askEl)) { if (!viaDirector()) ask(q, 'chip'); return; }
        unlock();
        if (askEl.classList.contains('l1-bchip')) hideCaption();
        ask(q, 'chip', { src: panel.contains(askEl) ? 'panel' : 'chip' });
        return;
      }
      // the visitor is using the page: if he's perched on a card or hanging, get down soon
      if ((state.perch || state.hang) && !root.contains(t) && !state.busyActions && !tourActive()) { clearTimeout(returnTimer); returnTimer = setTimeout(goHome, 1600); }
    });

    // ---- panel controls ----
    form.addEventListener('submit', function (e) { e.preventDefault(); unlock(); var v = input.value; input.value = ''; autosize(); ask(v, 'type', { src: 'panel' }); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true })); } });
    function autosize() { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; }
    input.addEventListener('input', autosize);
    voiceBtn.addEventListener('click', function () { setVoice(!voiceOn()); });
    micBtn.addEventListener('click', function () { talkClick(); });
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('[data-l1]'); if (!b) return;
      var k = b.getAttribute('data-l1');
      if (k === 'close') close(); else if (k === 'min') minimize(); else if (k === 'clear') clearChat(); else if (k === 'expand') expand();
    });
    panel.addEventListener('click', function (e) { if (state.peek && !e.target.closest('[data-l1="close"],[data-l1="min"],.l1-voice')) expand(); });
    D.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      var t = e.target;
      if (state.menu && (menuEl.contains(t) || t === charEl || t === tabEl || t === D.body || t === D.documentElement)) { e.stopPropagation(); menuClose({ focus: true }); return; }
      // only his own Escape: one meant for a page drawer or menu must not also shut the chat (it reopens by itself after)
      if (!state.open) return;
      if (!(root.contains(t) || t === D.body || t === D.documentElement) || foreignModal()) return;
      e.stopPropagation(); close();
    });
    if (VV) { VV.addEventListener('resize', onViewChange); VV.addEventListener('scroll', onViewChange); }
    function onViewChange() { var b = V.b; readView(); if (Math.abs(V.b - b) > 1 && !state.perch && !state.hang && actor.mode === 'idle' && !state.busyActions) actor.y = floorY(); actor.x = clamp(actor.x, minX(), maxX()); if (state.menu) placeMenu(); }
    addEventListener('resize', function () {
      measure();
      actor.x = clamp(actor.x, minX(), maxX());
      if (!state.perch && !state.hang && actor.mode === 'idle') actor.y = floorY();
      invalidateZones(); layoutSoon(160); if (state.menu) placeMenu();
    });
    if (RMQ.addEventListener) RMQ.addEventListener('change', function () { RM = reduced(); actor.reduced = RM; });

    // ---- voice: the mouth follows the clip; the mic's words go in the transcript ----
    var levels = { n: 0, max: 0, analyser: 0, aMax: 0, last: 0 }, wiredVoice = false;
    function wireVoice() {
      var Vc = W.LucaVoice; if (!Vc || wiredVoice || typeof Vc.on !== 'function') return;
      wiredVoice = true;
      Vc.on('speak:start', function (d) { if (d && d.persona && +d.persona !== 1) return; talking = true; root.classList.add('is-talking'); if (!state.hang) actor.clearGesture('listen'); });
      Vc.on('speak:level', function (d) {
        var v = d ? +d.v || 0 : 0;
        actor.voiceLevel(v); if (state.compact) tabActor.voiceLevel(v);
        if (v > 0) { levels.n++; levels.max = Math.max(levels.max, v); levels.last = performance.now(); if (d.src === 'analyser') { levels.analyser++; levels.aMax = Math.max(levels.aMax, v); } }
      });
      Vc.on('speak:end', function () { talking = false; root.classList.remove('is-talking'); actor.stopTalk(); tabActor.stopTalk(); if (cap && !phone && performance.now() > cap.until - 400) { clearTimeout(capTimer); capTimer = setTimeout(capExpire, 900); } });
      Vc.on('voice:change', function () { setSwitch('voice', voiceOn()); });
    }
    // ---- registration with the director (the one executor); the lab's bare agent as a fallback ----
    var registered = '';
    function register() {
      wireVoice();
      var Dr = W.LucaDirector;
      if (Dr && typeof Dr.register === 'function') {
        try { Dr.register({ persona: 1, body: body, ui: ui }); registered = 'director'; } catch (e) { console.warn('Luca 1: register failed', e); return false; }
        try { if (Dr.on) Dr.on('state', function () { setSwitch('voice', voiceOn()); setSwitch('follow', followOn()); }); } catch (e) { /* older director */ }
        setSwitch('voice', voiceOn()); setSwitch('follow', followOn());
        return true;
      }
      return false;
    }
    (function tryRegister(n) {
      if (register()) return;
      if (n < 60) { setTimeout(function () { tryRegister(n + 1); }, 150); return; }
      if (W.LucaAgent && typeof W.LucaAgent.register === 'function') { W.LucaAgent.register(body); registered = 'agent'; }
    })(0);

    // ---- public API ----
    function runAgent(steps, fallbackKey) {
      var A = W.LucaAgent;
      if (A && typeof A.run === 'function') return A.run(steps);
      var el = findTarget(fallbackKey); return el ? travelTo(el, {}).then(function () { return pointAt(el); }) : Promise.resolve(false);
    }
    W.Luca = {
      __shell: 'luca-1',
      open: function () { open(); }, close: function () { close(); }, toggle: toggle,
      isOpen: function () { return state.open || state.menu; },
      menu: function (on) { if (on === false) menuClose(); else menuOpen({ focus: !phone }); },
      ask: function (t) { return ask(t, 'chip'); },
      say: function (text, mood) {
        if (state.gated) { gateQueue.push({ type: 'say', text: text, mood: mood }); return Promise.resolve(); }
        liveLine({ say: text, html: '<p>' + esc(text) + '</p>', mood: mood || 'happy' }, {});
        return Promise.resolve();
      },
      walkTo: function (target) { return runAgent([{ do: 'travel', target: target }], target); },
      point: function (target) { return runAgent([{ do: 'point', target: target }], target); },
      emote: function (m) { emote(m); }, wave: function () { actor.gesture('hello', { dur: 1.8 }); },
      minimize: minimize, actor: actor, body: body, ui: ui,
      layout: function () { onLayoutEvent(); },
      __probe: { perchFor: function (el, why) { var p = perchFor(el, { why: why || 'tap' }); return p ? { x: Math.round(p.x), top: Math.round(p.top), own: p.own, el: p.el.tagName + '.' + String(p.el.className).slice(0, 30) } : null; },
        hangBar: function (el) { return !!hangBar(el); }, freeFloorX: function (x) { return freeFloorX(x); }, blocks: function () { return blockRects().length; }, headerBottom: function () { return headerBottom(); },
        // tuck him into the tab as if he had been standing at x (verifier checks)
        tuck: function (x) { if (isFinite(x)) actor.x = +x; setCompact(true); return true; },
        // resting spots: what his body would cover at (x, feet y), and the spot findRest picks near (x, y)
        rest: function (x, y) { var b = restBox(x, y); return contentRects().filter(function (k) { return k.l < b.r && k.r > b.l && k.t < b.b && k.b > b.t; }).map(function (k) { return [k.kind, Math.round(k.l), Math.round(k.t), Math.round(k.r), Math.round(k.b), k.el ? k.el.tagName + '.' + String(k.el.className && k.el.className.baseVal != null ? k.el.className.baseVal : k.el.className || '').slice(0, 24) : '']; }); },
        find: function (x, y) { var t0 = performance.now(); invalidateZones(); var sp = findRest({ x: x == null ? actor.x : x, y: y == null ? floorY() : y }); return sp ? { x: Math.round(sp.x), y: Math.round(sp.y), ledge: sp.ledge ? sp.ledge.tagName + '.' + String(sp.ledge.className || '').slice(0, 30) : null, ms: Math.round(performance.now() - t0) } : { none: true, ms: Math.round(performance.now() - t0) }; },
        content: function () { var t0 = performance.now(); invalidateZones(); var c = contentRects(); var by = {}; c.forEach(function (k) { by[k.kind] = (by[k.kind] || 0) + 1; }); by.ms = Math.round(performance.now() - t0); by.ledges = c.filter(function (k) { return k.ledge; }).length; return by; },
        // the speech card's candidate spots around his current anchor, with their cost (verifier checks)
        slots: function () { var a = anchor(), list = a.panel ? PANEL_SLOTS : a.tab ? TAB_SLOTS[tabSide > 0 ? 'r' : 'l'] : phone ? PHONE_SLOTS : SLOTS, rs = noGo(true);
          return { anchor: { cx: Math.round(a.cx), top: Math.round(a.top), tab: !!a.tab, panel: !!a.panel }, w: bubW, h: bubH, list: list.map(function (s) { var b = slotBox(s, a), bad = 0; rs.forEach(function (r) { if (hit(b, r, 6)) bad++; });
            return { side: s.side, f: s.f, box: [Math.round(b.l), Math.round(b.t), Math.round(b.r), Math.round(b.b)], out: b.l < V.l + 6 || b.r > V.r - 6 || b.t < V.t + 6 || b.b > V.b - 4, bad: bad, cost: +coverCost(b).toFixed(2) }; }) }; } },
      __debug: function () {
        return { state: { open: state.open, menu: state.menu, peek: state.peek, compact: state.compact, away: state.away, gated: state.gated, listen: state.listen, tour: state.tour, busy: state.busy, perch: !!state.perch, hang: !!state.hang },
          mode: actor.mode, x: Math.round(actor.x), y: Math.round(actor.y), H: H, registered: registered, slot: slot, bubble: bubble.hidden ? null : { text: bubbleT.textContent, rect: rectOf(bubble) },
          caption: cap ? cap.full : null, levels: levels, lastTap: lastTap, talking: talking, mouth: actor.P && actor.P.face ? actor.P.face.mouth : null,
          cost: Math.round(costAt(actor.x, state.perch || state.hang ? actor.y : floorY())), zones: avoidRects().map(function (r) { return [r.kind, Math.round(r.l), Math.round(r.t), Math.round(r.r), Math.round(r.b)]; }), pending: state.pending, perchLog: perchLog.slice() };
      }
    };
    function rectOf(el) { var r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }

    // a card in the chat that names something on the page lights it up on hover
    var refTimer = 0;
    log.addEventListener('mouseover', function (e) {
      var c = e.target.closest && e.target.closest('[data-luca-ref]'); if (!c || c.__l1hover) return;
      c.__l1hover = true; c.addEventListener('mouseleave', function () { c.__l1hover = false; }, { once: true });
      clearTimeout(refTimer);
      refTimer = setTimeout(function () {
        var el = findTarget(c.getAttribute('data-luca-ref')); if (!el) return;
        var r = el.getBoundingClientRect(); if (r.bottom < V.t || r.top > V.b) return;
        highlight(el, 1800); actor.lookAt(r.left + r.width / 2, r.top + r.height / 2, 1.6);
      }, 120);
    });

    // ---- start ----
    try { if (brain().injectCss) brain().injectCss(); } catch (e) { /* stub */ }
    measure();
    updateBag(false);
    micBtn.hidden = !micOk();
    var first = !st.seen;
    actor.y = floorY();
    // C2: the other Luca was mid-conversation (the visitor just switched): carry on instead of a cold greeting
    var prior = lastLucaTurn(false), fromOther = !!(prior && prior.by && prior.by !== 1);
    function pickUp() {
      var line = 'Picking up where Luca ' + prior.by + ' left off.';
      var lastReal = lastLucaTurn(true), care = !!(lastReal && /^care:/.test(lastReal.intent || ''));
      var m = { who: 'luca', text: line, html: '<p>Picking up where <b>Luca ' + esc(String(prior.by)) + '</b> left off.</p>', mood: care ? 'concerned' : 'happy', t: Date.now() };
      if (lastReal && Array.isArray(lastReal.chips)) m.chips = lastReal.chips.slice();
      if (lastReal && lastReal.intent) m.intent = lastReal.intent;
      addMsg(m);
      if (care) actor.mood('concerned', 4);   // C4: after a care reply, no wave and no grin
      else { actor.gesture('hello', { dur: 1.6 }); actor.mood('happy', 3); }
      speakLine(line, m.mood);
      announce(line);
    }
    function hello(tries) {
      tries = tries || 0;
      if (foreignModal() && tries < 90) { setTimeout(function () { hello(tries + 1); }, 700); return; }   // a page dialog is up: wait
      if (fromOther) { fromOther = false; pickUp(); saveState(); return; }
      if (!first) return;
      actor.gesture('hello', { dur: 1.9 });
      // a ?ask= link or a ?tour= is about to talk: the greeting goes in the chat quietly
      var linked = /[?&#](ask|tour)=/.test(location.href) || tourActive() || hadAsk || dirBusy();
      if (linked && conv.length) { saveState(); return; }   // the visitor is already talking to him: no hello on top
      var Dr = W.LucaDirector;
      if (!linked && !conv.length && viaDirector() && typeof Dr.greet === 'function') { Dr.greet(); saveState(); return; }
      var r = null; try { r = brain().greet(ctx()); } catch (e) { r = null; }
      Promise.resolve(r).then(function (g) {
        g = g || STUB.greet();
        if (!conv.length) {
          var m = { who: 'luca', by: 1, text: g.say, html: g.html || null, mood: g.mood, t: Date.now() };
          if (Array.isArray(g.chips)) m.chips = g.chips.slice();
          if (g.intent) m.intent = String(g.intent);
          conv.push(m); save();
        }
        actor.mood(g.mood || 'happy', 3);
        if (linked || (W.LucaTours && W.LucaTours.active)) return;
        lastReply = { text: g.say, chips: chipsFor(g.chips, g.intent).slice(0, 3), t: performance.now() };
        speakLine(g.say, g.mood, g.voice);
      });
      saveState();
    }
    function intro() {
      return new Promise(function (done) {
        if (first && !RM) {
          // he walks in from the side, every time, on every screen: to a clear spot on the floor, or along the floor
          // and up onto a card's top edge; with nowhere clear in view he still walks in and waves, then tucks away
          actor.x = V.r + Wd; actor.facing = -1; place();
          setTimeout(function () {
            invalidateZones();
            var sp = findRest({ x: homeX(), y: floorY() }, { ledgePen: 220 }), tok = ++motionToken;
            var go = sp ? goRest(sp, tok) : walk(homeX(), { faceEnd: 0 });
            go.then(function () { hello(0); setTimeout(done, 900); });
          }, 900);
        } else {
          actor.x = st.x ? clamp(st.x, minX(), maxX()) : homeX();
          if (st.x && !st.open) { var z = zone(); actor.x = clamp(actor.x, z[0], z[1]); }
          actor.y = floorY();
          var sp1 = findRest({ x: actor.x, y: floorY() }, { ledgePen: 220 });
          if (sp1) { actor.x = sp1.x; actor.y = sp1.y; if (sp1.ledge) state.perch = { el: sp1.ledge, offX: actor.x - sp1.ledge.getBoundingClientRect().left, since: performance.now() }; }
          charEl.classList.add('l1-fade'); place();
          setTimeout(function () { charEl.classList.remove('l1-fade'); }, 60);
          if (st.open && !phone) open({ silent: true, auto: true });
          if (first || fromOther) setTimeout(function () { hello(0); }, 900);
          saveState();
          setTimeout(done, first || fromOther ? 1500 : 300);
        }
        layoutSoon(120);
      });
    }
    // C3: behind Option C's entry gate (html[data-gate="open"]) he is hidden and inert; work waits in a queue
    function isGated() { return D.documentElement.getAttribute('data-gate') === 'open'; }
    function gate() {
      if (state.gated) return;
      state.gated = true; root.hidden = true; root.inert = true;
      if (state.open) { state.reopen = true; close({ noFocus: true, auto: true }); }
      menuClose(); hideCaption(); clearHighlight();
    }
    var introStarted = false, introDone = false;
    function runQueue() {
      var q = gateQueue.splice(0);
      q.forEach(function (it, i) {
        setTimeout(function () {
          if (it.type === 'ask') ask(it.text, it.via, { src: it.src });
          else if (it.type === 'open') open();
          else if (it.type === 'menu') menuOpen({});
          else if (it.type === 'say') W.Luca.say(it.text, it.mood);
          else if (it.type === 'reply') ui.reply(it.r, it.o);
          else if (it.type === 'caption') ui.caption(it.text, it.o);
        }, i * 60);
      });
    }
    function ungate() {
      var was = state.gated;
      state.gated = false; root.hidden = false; root.inert = false;
      if (was) { readView(); measure(); invalidateZones(); }
      if (!introStarted) { introStarted = true; intro().then(function () { introDone = true; runQueue(); }); }
      else if (introDone) runQueue();
    }
    W.addEventListener('grey:gate', function (e) { if (e && e.detail && e.detail.open) gate(); else ungate(); });
    if (W.MutationObserver) new MutationObserver(function () { if (isGated()) gate(); else if (state.gated) ungate(); }).observe(D.documentElement, { attributes: true, attributeFilter: ['data-gate'] });
    W.addEventListener('grey:layout', onLayoutEvent);
    requestAnimationFrame(loop);
    if (isGated()) { state.gated = true; root.hidden = true; root.inert = true; actor.x = V.r + Wd; }
    else ungate();
  }
})();

/* The Grey · Luca lab: a stand-in body for LucaAgent (window.LucaStub)
 *
 * A small glowing "L" orb that implements the body adapter from qa/ROUND-2.md, so the agent and the tours can be tested
 * on the real pages before the Luca 1 and Luca 2 shells integrate. It glides to targets (perching beside them, never on
 * top, clear of [data-luca-avoid] zones and the option switcher), taps with a squash, points with a little nub, and
 * shows say() text in a bubble (spoken through LucaVoice when voice is on and unlocked).
 * Tap the orb for the quick menu: type or say what you need, suggestion chips, tours (Show me / Guide me), Follow and
 * Voice toggles. While a tour runs, the bubble carries "2 / 6", Next, Do it for me and Stop.
 *
 * Round 2b: with window.LucaDirector loaded the stub is a plain shell. It registers {persona, body, ui} with the director,
 * every ask goes through LucaDirector.ask, body.say is LucaDirector.speak, and the director drives the bubble, the menu,
 * the mic state and the tour controls through the ui callbacks below. Without the director (old lab pages) it falls back
 * to its own small ask path.
 * Load order: grey-core (page), luca.js (brain, voice, agent, tours, director), this file. ?stub=1 on any page makes
 * luca.js load this file instead of the chosen shell. Lab page: luca/lab/agent.html.
 * URL: ?shell=show keeps the real shells visible (hidden by default so only one Luca is on screen);
 *      ?tour=<id>&mode=show|guide starts a tour once the page is ready (luca.js does it when it is on the page).
 * API: window.LucaStub = {body, ui, open(), close(), handle(text), park()}. Test/lab only; not shipped to the client.
 */
(function () {
  'use strict';
  var W = window, D = document;
  if (W.LucaStub || !D || !D.body) return;

  var SZ = 48, PAD = 8;
  var HREF = String(location.href);
  var SHOW_SHELLS = /[?&#]shell=show\b/.test(HREF);
  function A() { return W.LucaAgent || null; }
  function T() { return W.LucaTours || null; }
  function V() { return W.LucaVoice || null; }
  function Dir() { return W.LucaDirector || null; }
  function persona() { try { return String(W.LucaLoader && W.LucaLoader.choice) === '2' ? 2 : 1; } catch (e) { return 1; } }
  function fast() { try { return !!A().config().fast; } catch (e) { return false; } }
  function reduced() { try { return W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, Math.max(0, ms)); }); }
  function vw() { return W.innerWidth; }
  function vh() { return W.innerHeight; }

  /* ---------------- styles ---------------- */
  var css = D.createElement('style'); css.id = 'luca-stub-css';
  css.textContent = [
    '[data-luca-ui=stub]{font:500 14px/1.4 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:#e9f2fb;letter-spacing:0}',
    '.lsb-orb{position:fixed;left:0;top:0;z-index:9100;width:48px;height:48px;border:0;padding:0;border-radius:50%;cursor:pointer;',
    'background:radial-gradient(circle at 35% 30%,#fff 0,#c9f1ff 18%,#63c7ff 48%,#1f74d6 82%,#1556b0 100%);',
    'box-shadow:0 0 0 1px rgba(255,255,255,.55) inset,0 6px 22px rgba(20,90,200,.45),0 0 calc(18px + var(--lv,0)*26px) rgba(99,199,255,calc(.45 + var(--lv,0)*.4));',
    'transition:transform .6s cubic-bezier(.45,.05,.2,1),opacity .25s;will-change:transform;-webkit-tap-highlight-color:transparent}',
    '.lsb-orb:focus-visible{outline:2px solid #fff;outline-offset:3px}',
    '.lsb-face{position:absolute;inset:0;display:grid;place-items:center;border-radius:50%;font:800 20px/1 Inter,system-ui,sans-serif;color:#fff;',
    'text-shadow:0 1px 2px rgba(10,50,120,.6);transition:transform .14s cubic-bezier(.3,1.6,.5,1)}',
    '.lsb-orb.is-tap .lsb-face{transform:scale(1.18,.8)}',
    '.lsb-orb.is-busy:after{content:"";position:absolute;inset:-5px;border-radius:50%;border:2px solid rgba(160,225,255,.55);border-top-color:#fff;animation:lsb-spin 1s linear infinite}',
    '@keyframes lsb-spin{to{transform:rotate(360deg)}}',
    '.lsb-nub{position:absolute;left:50%;top:50%;width:0;height:0;transition:transform .3s ease,opacity .2s;opacity:0}',
    '.lsb-nub:before{content:"";position:absolute;left:24px;top:-6px;border:6px solid transparent;border-left:10px solid #8fdcff;filter:drop-shadow(0 0 4px rgba(99,199,255,.9))}',
    '.lsb-orb.is-point .lsb-nub{opacity:1}',
    '.lsb-bubble{position:fixed;left:0;top:0;z-index:9150;max-width:min(300px,calc(100vw - 24px));padding:10px 13px;border-radius:14px;',
    'background:rgba(13,18,27,.94);border:1px solid rgba(140,200,255,.22);box-shadow:0 12px 34px rgba(0,0,0,.38);backdrop-filter:blur(10px);',
    'opacity:0;transform:translateY(6px);transition:opacity .2s,transform .2s;pointer-events:none}',
    '.lsb-bubble.is-on{opacity:1;transform:none;pointer-events:auto}',
    '.lsb-bubble p{margin:0}',
    '.lsb-tour{display:flex;align-items:center;gap:6px;margin-bottom:6px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#8fdcff}',
    '.lsb-tour b{margin-left:auto;color:#9fb3c8;font-weight:600}',
    '.lsb-ctl{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}',
    '.lsb-btn{appearance:none;border:1px solid rgba(140,200,255,.35);background:rgba(99,199,255,.1);color:#e9f2fb;border-radius:999px;padding:5px 11px;',
    'font:600 12px/1.2 inherit;font-family:inherit;cursor:pointer}',
    '.lsb-btn:hover{background:rgba(99,199,255,.22)}',
    '.lsb-btn--go{background:#63c7ff;border-color:#63c7ff;color:#06223f}',
    '.lsb-btn--go:hover{background:#8fdcff}',
    '.lsb-menu{position:fixed;z-index:9200;right:16px;bottom:84px;width:min(340px,calc(100vw - 24px));max-height:min(560px,calc(100vh - 110px));overflow:auto;',
    'padding:14px;border-radius:18px;background:rgba(13,18,27,.97);border:1px solid rgba(140,200,255,.22);box-shadow:0 18px 50px rgba(0,0,0,.45);display:none}',
    '.lsb-menu.is-on{display:block}',
    '.lsb-tip{margin:0 0 10px;font-size:13px;color:#b9c9da}.lsb-tip:empty{display:none}.lsb-tip:before{content:"";display:inline-block;width:6px;height:6px;margin:0 8px 1px 0;border-radius:50%;background:#63c7ff;box-shadow:0 0 8px #63c7ff}',
    '.lsb-menu h4{margin:12px 0 6px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#8fa6bd;font-weight:700}',
    '.lsb-row{display:flex;gap:6px}',
    '.lsb-in{flex:1;min-width:0;border:1px solid rgba(140,200,255,.3);background:rgba(255,255,255,.04);color:#fff;border-radius:12px;padding:9px 11px;font:500 14px/1.2 inherit;font-family:inherit}',
    '.lsb-in::placeholder{color:#7f93a8}',
    '.lsb-chips{display:flex;flex-wrap:wrap;gap:6px}',
    '.lsb-t{display:flex;align-items:center;gap:6px;padding:6px 0;border-top:1px solid rgba(255,255,255,.06)}',
    '.lsb-t span{flex:1;min-width:0}.lsb-t small{display:block;color:#8fa6bd;font-size:12px}',
    '.lsb-sw{display:flex;gap:14px;margin-top:10px;color:#b9c9da;font-size:13px}.lsb-sw label{display:flex;gap:6px;align-items:center;cursor:pointer}',
    '.lsb-reply{margin-top:10px;padding:10px;border-radius:12px;background:rgba(255,255,255,.04);font-size:13px;color:#d6e3f0;display:none}',
    '.lsb-reply.is-on{display:block}',
    '.lsb-reply .lsb-chips{margin-top:8px}.lsb-reply .lsb-you{display:block;margin-bottom:6px;color:#8fa6bd;font-size:12px}',
    '.lsb-reply table{border-collapse:collapse;width:100%;margin-top:6px;font-size:12px}.lsb-reply td,.lsb-reply th{padding:3px 4px;border-top:1px solid rgba(255,255,255,.08);text-align:left}',
    '.lsb-reply a,.lsb-reply [data-luca-act],.lsb-reply [data-luca-ask]{color:#8fdcff;cursor:pointer}',
    '.lsb-heard{margin:8px 0 0;font-size:12px;color:#8fdcff;min-height:0}.lsb-heard:empty{display:none}',
    '.lsb-btn[data-k=talk].is-on{background:#63c7ff;color:#06223f}',
    '@media (prefers-reduced-motion:reduce){.lsb-orb{transition:opacity .2s}.lsb-orb.is-busy:after{animation:none}}'
  ].join('');
  (D.head || D.documentElement).appendChild(css);
  if (!SHOW_SHELLS) {
    var hide = D.createElement('style'); hide.id = 'luca-stub-hide-shells';
    hide.textContent = '.l1-root,.l2-root,#l2-panel,[data-luca-ui]:not([data-luca-ui=stub]){display:none!important}';
    (D.head || D.documentElement).appendChild(hide);
  }

  /* ---------------- DOM ---------------- */
  var root = D.createElement('div'); root.setAttribute('data-luca-ui', 'stub');
  root.innerHTML =
    '<button class="lsb-orb" type="button" aria-label="Luca: tap to tell me what you need" aria-expanded="false"><span class="lsb-face">L</span><span class="lsb-nub"></span></button>' +
    '<div class="lsb-bubble" role="status" aria-live="polite"></div>' +
    '<div class="lsb-menu" role="dialog" aria-label="Luca">' +
      '<p class="lsb-tip"></p>' +
      '<div class="lsb-row"><input class="lsb-in" type="text" placeholder="Ask or tell me what to do\u2026" aria-label="Ask Luca or tell him what to do" autocomplete="off">' +
      '<button class="lsb-btn lsb-btn--go" type="button" data-k="send">Go</button><button class="lsb-btn" type="button" data-k="talk" aria-label="Talk to Luca">Talk</button></div>' +
      '<p class="lsb-heard" aria-live="polite"></p>' +
      '<div class="lsb-reply" aria-live="polite"></div>' +
      '<h4>Try</h4><div class="lsb-chips"></div>' +
      '<h4>Walk me through it</h4><div class="lsb-tours"></div>' +
      '<div class="lsb-sw"><label><input type="checkbox" data-k="follow"> Follow me</label><label><input type="checkbox" data-k="voice"> Voice</label></div>' +
    '</div>';
  D.body.appendChild(root);
  var orb = root.querySelector('.lsb-orb'), nub = root.querySelector('.lsb-nub'), bub = root.querySelector('.lsb-bubble');
  var menu = root.querySelector('.lsb-menu'), input = root.querySelector('.lsb-in'), reply = root.querySelector('.lsb-reply');
  var heard = root.querySelector('.lsb-heard'), talkBtn = root.querySelector('[data-k=talk]');
  var pos = { x: 0, y: 0 };

  /* ---------------- movement ---------------- */
  function avoidRects() {
    var out = [];
    Array.prototype.forEach.call(D.querySelectorAll('[data-luca-avoid],.gsw'), function (e) {
      var r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) out.push(r);
    });
    return out;
  }
  function hits(x, y, r) { return x < r.right + 4 && x + SZ > r.left - 4 && y < r.bottom + 4 && y + SZ > r.top - 4; }
  function clamp(x, y) { return { x: Math.max(PAD, Math.min(vw() - SZ - PAD, x)), y: Math.max(PAD, Math.min(vh() - SZ - PAD, y)) }; }
  function coversControl(c, target) {   // don't park on top of another button or link
    try {
      var list = D.elementsFromPoint(c.x + SZ / 2, c.y + SZ / 2);
      for (var i = 0; i < list.length; i++) {
        var e = list[i]; if (root.contains(e)) continue;
        var ctl = e.closest && e.closest('a[href],button,input,select,textarea,[role=button],[role=tab]');
        return !!ctl && !(target && target.contains && (target === ctl || target.contains(ctl) || ctl.contains(target)));
      }
    } catch (e) { /* old browser */ }
    return false;
  }
  function spotFor(target) {
    var avoid = avoidRects(), r = target && target.getBoundingClientRect ? target.getBoundingClientRect() : target, cands = [];
    if (!r) return clamp(vw() - SZ - 24, vh() - SZ - 36);
    if (target && !target.getBoundingClientRect) {   // a spot (follow mode): stand there
      cands.push([r.left, r.top]);
    } else {
      var cy = Math.max(r.top, 0) + Math.min(r.height, 56) / 2 - SZ / 2;
      cands.push([r.right + 10, cy], [r.left - SZ - 10, cy], [Math.min(r.right, r.left + 160) - SZ / 2, r.top - SZ - 8], [r.left + 12, r.bottom + 8]);
    }
    var first = null;
    for (var i = 0; i < cands.length; i++) {
      var c = clamp(cands[i][0], cands[i][1]);
      if (!first) first = c;
      var onTarget = target && target.getBoundingClientRect && hits(c.x, c.y, r) && !(r.width > vw() * 0.8 && r.height > vh() * 0.6);
      if (onTarget || avoid.some(function (a) { return hits(c.x, c.y, a); }) || coversControl(c, target)) continue;
      return c;
    }
    // every side blocked: slide up out of avoid zones
    var f = first;
    for (var k = 0; k < 12 && avoid.some(function (a) { return hits(f.x, f.y, a); }); k++) f = clamp(f.x, f.y - 40);
    return f;
  }
  function moveTo(p, ms) {
    var d = Math.hypot(p.x - pos.x, p.y - pos.y);
    var dur = reduced() ? 0 : Math.round(Math.max(260, Math.min(900, 220 + d * 0.9)) / (fast() ? 4 : 1));
    pos = p;
    orb.style.transitionDuration = (ms != null ? ms : dur) + 'ms';
    if (reduced()) { orb.style.opacity = '0'; }
    orb.style.transform = 'translate3d(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px,0)';
    placeBubble();
    if (reduced()) { setTimeout(function () { orb.style.opacity = '1'; }, 60); return sleep(140); }
    return sleep((ms != null ? ms : dur) + 20);
  }
  function park() { return moveTo(spotFor({ left: vw() - SZ - 24, top: vh() - SZ - 36, right: vw() - 24, bottom: vh() - 36, width: SZ, height: SZ })); }
  function placeBubble() {
    if (!bub.classList.contains('is-on')) return;
    var bw = bub.offsetWidth || 260, bh = bub.offsetHeight || 60;
    // above the orb (or below near the top), leaning away from the nearer edge; beside it when there's no room
    var x = Math.max(PAD, Math.min(vw() - bw - PAD, pos.x + SZ / 2 > vw() / 2 ? pos.x + SZ - bw : pos.x));
    var y = pos.y - bh - 10;
    if (y < PAD) y = pos.y + SZ + 10;
    if (y + bh > vh() - PAD) { x = pos.x + SZ / 2 > vw() / 2 ? pos.x - bw - 12 : pos.x + SZ + 12; y = pos.y + SZ / 2 - bh / 2; }
    x = Math.max(PAD, Math.min(vw() - bw - PAD, x)); y = Math.max(PAD, Math.min(vh() - bh - PAD, y));
    bub.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)';
  }

  /* ---------------- the body adapter ---------------- */
  var hideT = 0, sayN = 0, tourCtl = '';
  function showBubble(html) {
    clearTimeout(hideT);
    bub.innerHTML = html; bub.classList.add('is-on'); placeBubble();
  }
  function hideBubbleSoon(ms) { clearTimeout(hideT); hideT = setTimeout(function () { if (!tourCtl) bub.classList.remove('is-on'); }, ms); }
  var body = {
    travelTo: function (target, opts) {
      orb.classList.remove('is-point');
      return moveTo(spotFor(target)).then(function () { void opts; });
    },
    tap: function (el) {
      var r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
      orb.classList.add('is-tap');
      var lunge = 0;
      if (r) {
        var dx = r.left + r.width / 2 - (pos.x + SZ / 2), dy = r.top + Math.min(r.height, 60) / 2 - (pos.y + SZ / 2), d = Math.hypot(dx, dy) || 1;
        lunge = Math.min(22, d * 0.35);
        orb.style.transitionDuration = '120ms';
        orb.style.transform = 'translate3d(' + Math.round(pos.x + dx / d * lunge) + 'px,' + Math.round(pos.y + dy / d * lunge) + 'px,0)';
      }
      return sleep(fast() ? 40 : 140).then(function () {
        setTimeout(function () { orb.classList.remove('is-tap'); orb.style.transitionDuration = '200ms'; orb.style.transform = 'translate3d(' + Math.round(pos.x) + 'px,' + Math.round(pos.y) + 'px,0)'; }, fast() ? 30 : 120);
      });
    },
    point: function (el) {
      var r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null; if (!r) return;
      var a = Math.atan2(r.top + Math.min(r.height, 60) / 2 - (pos.y + SZ / 2), r.left + r.width / 2 - (pos.x + SZ / 2)) * 180 / Math.PI;
      nub.style.transform = 'rotate(' + Math.round(a) + 'deg)';
      orb.classList.add('is-point');
    },
    say: function (text, mood) {
      if (Dir() && Dir().registered) return Dir().speak(text, { mood: mood });   // the caption comes back through ui.caption
      var n = ++sayN;
      showBubble(tourHead() + '<p>' + esc(text) + '</p>' + tourCtl);
      var v = V(), spoken = null;
      try { if (v && v.enabled && v.unlocked && v.supported && v.supported.tts) spoken = v.speak(text, { persona: 1, mood: mood || 'neutral' }); } catch (e) { spoken = null; }
      var read = fast() ? Math.min(500, 120 + text.length * 3) : Math.min(6500, 700 + text.length * 38);
      return Promise.resolve(spoken).then(function (reason) {
        // spoken to the end, or cut off by Stop or a newer line: done. Not spoken (no voice, an engine error): reading time
        if (spoken && (reason == null || reason === 'done' || reason === 'stopped' || n !== sayN)) return null;
        return n === sayN ? sleep(read) : null;
      }).then(function () { if (n === sayN) hideBubbleSoon(4000); });
    },
    idle: function () { orb.classList.remove('is-point', 'is-busy'); hideBubbleSoon(2500); return park(); }
  };

  /* ---------------- tours in the bubble ---------------- */
  var tourState = null;
  function tourHead() {
    if (!tourState) return '';
    return '<div class="lsb-tour">' + esc(tourState.title) + '<b>' + (tourState.i + 1) + ' / ' + tourState.total + '</b></div>';
  }
  function setTourCtl(p) {
    if (!p) { tourCtl = ''; tourState = null; return; }
    var t = (T() && T().list({ route: 'home' }).filter(function (x) { return x.id === p.id; })[0]) || { title: p.id };
    tourState = { title: t.title, i: p.i, total: p.total };
    tourCtl = '<div class="lsb-ctl">' + (p.mode === 'guide' && p.waitingForUser ? '<button class="lsb-btn lsb-btn--go" type="button" data-k="doit">Do it for me</button>' : '') +
      '<button class="lsb-btn" type="button" data-k="next">Next</button><button class="lsb-btn" type="button" data-k="stop">Stop</button></div>';
  }
  function hookTours() {
    var t = T(); if (!t || hookTours.done || Dir()) return; hookTours.done = true;
    t.on('tour:step', function (p) {
      setTourCtl(p);
      if (p.waitingForUser) showBubble(tourHead() + '<p>' + esc(p.say) + '</p>' + tourCtl);
    });
    t.on('tour:end', function (p) {
      setTourCtl(null); orb.classList.remove('is-busy');
      if (p.completed) hideBubbleSoon(3500); else bub.classList.remove('is-on');
    });
  }
  bub.addEventListener('click', function (e) {
    var k = e.target && e.target.getAttribute && e.target.getAttribute('data-k'), t = T(); if (!k || !t) return;
    if (k === 'next') t.next(); else if (k === 'doit') t.doIt(); else if (k === 'stop') t.stop();
  });

  /* ---------------- quick menu ---------------- */
  /* 3 to 5 suggestions for this page (ROUND-2 feature 4): things Luca can do here, then one question for the brain */
  var CHIPS = {
    home: ['Take me to vetted vendors', 'Show me the heat map', 'Open BPC-157', 'Search for retatrutide'],
    vendors: ['Open Apex', 'Where is the search?', 'Scroll down', 'Take me to the COA library'],
    vendor: ['Explain the Grey Score', 'Scroll down', 'Go back', 'Take me to vetted vendors'],
    compounds: ['Open BPC-157', 'Search for retatrutide', 'Scroll down', 'Open my Bid List'],
    compound: ['Open my Bid List', 'Explain this chart', 'Scroll down', 'Go back'],
    bidding: ['Open my Bid List', 'Walk me through bidding', 'Take me to the market board'],
    bid: ['Explain the bid board', 'Scroll down', 'Take me to bidding'],
    intelligence: ['Explain the heat map', 'Show me the rankings', 'Scroll down', 'Take me to vetted vendors'],
    coas: ['Search for BPC-157', 'Scroll down', 'Take me to vetted vendors'],
    pricing: ['Take me to the application', 'Scroll down', 'Go back'],
    apply: ['Scroll down', 'Take me to pricing', 'Go home'],
    cart: ['Take me to checkout', 'Open my Bid List', 'Go back'],
    checkout: ['Scroll down', 'Open my cart', 'Go back'],
    track: ['Scroll down', 'Take me to vetted vendors', 'Go home'],
    about: ['Take me to the COA library', 'Take me to vetted vendors', 'Go home']
  };
  function ctx() { var P = W.GreyPage; return { page: { option: P && P.option, route: P && P.route, params: P && P.params } }; }
  function chips() {
    var route = (W.GreyPage && W.GreyPage.route) || 'home', list = (CHIPS[route] || CHIPS.home).slice(0, 4);
    try { var q = W.LucaBrain && W.LucaBrain.suggest ? (W.LucaBrain.suggest(ctx()) || [])[0] : null; if (q && list.indexOf(q) < 0) list.push(q); } catch (e) { /* brain busy */ }
    return list.slice(0, 5);
  }
  function renderMenu() {
    if (Dir()) return renderDirectorMenu();
    var tip = null; try { tip = T() && T().tip ? T().tip((W.GreyPage && W.GreyPage.route) || 'home') : null; } catch (e) { tip = null; }
    root.querySelector('.lsb-tip').textContent = tip || '';
    root.querySelector('.lsb-chips').innerHTML = chips().map(function (c) { return '<button class="lsb-btn" type="button" data-say="' + esc(c) + '">' + esc(c) + '</button>'; }).join('');
    var list = T() ? T().list(ctx()) : [];
    root.querySelector('.lsb-tours').innerHTML = list.map(function (t) {
      return '<div class="lsb-t"><span>' + esc(t.title) + '<small>' + esc(t.blurb) + '</small></span>' +
        '<button class="lsb-btn lsb-btn--go" type="button" data-tour="' + esc(t.id) + '" data-mode="show">Show me</button>' +
        '<button class="lsb-btn" type="button" data-tour="' + esc(t.id) + '" data-mode="guide">Guide me</button></div>';
    }).join('');
    var f = root.querySelector('[data-k=follow]'), v = root.querySelector('[data-k=voice]');
    f.checked = !!(A() && A().follow); v.checked = !!(V() && V().enabled); v.disabled = !V();
    root.querySelector('[data-k=talk]').hidden = !(V() && V().supported && V().supported.stt);
  }
  function renderDirectorMenu() {
    var m = Dir().menu();
    root.querySelector('.lsb-tip').textContent = m.tip || '';
    input.placeholder = m.placeholder || input.placeholder;
    root.querySelector('.lsb-chips').innerHTML = m.chips.map(function (c) { return '<button class="lsb-btn" type="button" data-say="' + esc(c.ask) + '">' + esc(c.label) + '</button>'; }).join('');
    root.querySelector('.lsb-tours').innerHTML = m.tours.map(function (t) {
      return '<div class="lsb-t"><span>' + esc(t.title) + '<small>' + esc(t.blurb || '') + '</small></span>' +
        '<button class="lsb-btn lsb-btn--go" type="button" data-tour="' + esc(t.id) + '" data-mode="show">Show me</button>' +
        '<button class="lsb-btn" type="button" data-tour="' + esc(t.id) + '" data-mode="guide">Guide me</button></div>';
    }).join('');
    root.querySelector('[data-k=follow]').checked = !!m.follow;
    var v = root.querySelector('[data-k=voice]'); v.checked = !!m.voice; v.disabled = !V();
    talkBtn.hidden = !m.mic; talkBtn.title = m.micHint || '';
    talkBtn.classList.toggle('is-on', !!m.listening);
  }
  function open() { renderMenu(); menu.classList.add('is-on'); orb.setAttribute('aria-expanded', 'true'); try { if (V()) V().attentive = true; } catch (e) { /* no voice */ } setTimeout(function () { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }, 30); }
  function close() { menu.classList.remove('is-on'); orb.setAttribute('aria-expanded', 'false'); try { if (V()) V().attentive = false; } catch (e) { /* no voice */ } }
  orb.addEventListener('click', function () {
    try { if (V()) V().unlock(); } catch (e) { /* no voice */ }
    if (menu.classList.contains('is-on')) close(); else open();
  });
  D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('is-on')) close(); });
  D.addEventListener('pointerdown', function (e) { if (menu.classList.contains('is-on') && !root.contains(e.target)) close(); }, true);
  menu.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button,input') : null; if (!b) return;
    var k = b.getAttribute('data-k');
    if (b.hasAttribute('data-say')) { handle(b.getAttribute('data-say'), 'chip'); return; }
    if (b.hasAttribute('data-tour')) { close(); if (Dir()) Dir().run([{ type: 'tour', id: b.getAttribute('data-tour'), mode: b.getAttribute('data-mode') }]); else if (T()) T().start(b.getAttribute('data-tour'), { mode: b.getAttribute('data-mode') }); return; }
    if (k === 'send') handle(input.value, 'type');
    else if (k === 'talk') talk();
    else if (k === 'follow') { if (Dir()) Dir().setFollow(b.checked); else if (A()) A().follow = b.checked; }
    else if (k === 'voice') { if (Dir()) Dir().setVoice(b.checked); else if (V()) { V().enabled = b.checked; if (b.checked) V().unlock(); } }
  });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); handle(input.value, 'type'); } });
  function talk() {
    if (Dir()) { Dir().listen(V() && V().listening !== 'off' ? 'off' : 'once'); return; }
    var v = V(); if (!v) return;
    try { v.unlock(); v.listen({ mode: 'once' }); } catch (e) { /* no mic */ }
  }
  if (V()) V().on('listen:final', function (p) {
    if (Dir()) return;   // the director acts on every final (an empty one opens this menu)
    var said = p && (p.command || p.text); if (!said) return;
    if (T() && T().word && T().word(said)) return;   // "next", "do it for me", "stop" while a tour runs
    if (menu.classList.contains('is-on') || p.wake) handle(said);
  });

  function tourIntent(text) {
    var l = String(text).toLowerCase();
    if (!/\b(walk me through|guide me|show me how|tour|teach me|how (do|does|can) (i|it|bidding|buying)|how to)\b/.test(l)) return null;
    var id = /\b(bid|bidding|auction)\b/.test(l) ? 'bid' : /\b(buy|checkout|check out|purchase|cart)\b/.test(l) ? 'buy' :
      /\b(judge|grey score|trust|vet|vendor)\b/.test(l) ? 'vendor' : /\b(join|sell|pricing|apply|list my)\b/.test(l) ? 'join' :
      /\b(track|tracking|order status)\b/.test(l) ? 'track' : 'site';
    return { id: id, mode: /\b(guide me|let me|i'?ll (do|click|tap)|teach me|walk me through)\b/.test(l) ? 'guide' : 'show' };
  }
  function handle(text, via) {
    text = String(text || '').trim();
    if (Dir()) { input.value = ''; return Dir().ask(text, { via: via || 'type' }); }
    if (!text) return Promise.resolve();
    input.value = '';
    if (T() && T().word && T().word(text)) { close(); return Promise.resolve(); }
    var ag = A(), tr = tourIntent(text);
    if (tr && T()) { close(); return T().start(tr.id, { mode: tr.mode }); }
    var c = ag ? ag.parse(text) : null;
    if (c && c.confidence >= 0.6) {
      close(); orb.classList.add('is-busy');
      return ag.perform(c).then(function (r) { orb.classList.remove('is-busy'); if (r && r.say && !r.said) return body.say(r.say); });
    }
    if (W.LucaBrain && typeof W.LucaBrain.ask === 'function') {
      return W.LucaBrain.ask(text, ctx()).then(function (r) {
        r = r || {};
        reply.innerHTML = esc(r.say || ''); reply.classList.toggle('is-on', !!r.say);
        if (r.say) body.say(r.say.length > 240 ? r.say.slice(0, 236) + '\u2026' : r.say);
        return runActions(r.actions || []);
      }, function () { /* brain error: already handled by the brain */ });
    }
    return body.say('Try \u201ctake me to vetted vendors\u201d or \u201cshow me the heat map\u201d.');
  }
  function runActions(list) {
    var ag = A(); if (!ag) return Promise.resolve();
    return list.reduce(function (p, a) {
      return p.then(function () {
        if (!a || !a.type) return;
        if (a.type === 'navigate') { close(); return ag.go(a.route, a.params || {}); }
        if (a.type === 'walkTo' || a.type === 'point' || a.type === 'highlight' || a.type === 'show') return ag.run([{ do: a.type === 'highlight' ? 'highlight' : 'point', target: a.target, optional: true }]);
        if (a.type === 'openBidList') return ag.run([{ do: 'tap', target: 'bidlist', optional: true }]);
        if (a.type === 'openCart') return ag.run([{ do: 'tap', target: 'cart', optional: true }]);
        if (a.type === 'emote') return;
        if (W.LucaBrain && W.LucaBrain.exec) return Promise.resolve(W.LucaBrain.exec(a)).then(function () {}, function () {});
      });
    }, Promise.resolve());
  }

  /* ---------------- voice mouth, register, URL tours ---------------- */
  if (V()) {
    V().on('speak:level', function (p) { orb.style.setProperty('--lv', String((p && p.v) || 0)); });
    V().on('speak:end', function () { orb.style.setProperty('--lv', '0'); });
  }
  W.addEventListener('resize', function () { moveTo(clamp(pos.x, pos.y), 0); });

  /* ---------------- the shell ui the director drives (round 2b) ---------------- */
  var MOVES = /^(navigate|go|walkTo|point|show|highlight|openBidList|openCart|click|scroll|type|back|forward|perform|explain|tour)$/;
  var captionOf = null;
  function chipsOf(r) {
    // C4: explicit chips: [] means none; care: and guard: replies show only what the brain gave
    if (!r || !Array.isArray(r.chips)) return [];
    return r.chips.slice(0, 4).map(function (c) { return typeof c === 'string' ? { label: c, ask: c } : { label: c.label || c.ask, ask: c.ask || c.label }; });
  }
  var ui = {
    reply: function (r, o) {
      o = o || {};
      if (!r) return;
      if (o.stale) return;
      var you = o.text && o.via !== 'event' && o.via !== 'exec' ? '<span class="lsb-you">You: ' + esc(o.text) + '</span>' : '';
      var html = r.html ? String(r.html) : (r.say ? '<p>' + esc(r.say) + '</p>' : '');
      var ch = chipsOf(r);
      if (!html && !ch.length) {
        if (you && o.via !== 'voice') { reply.innerHTML = you; reply.classList.add('is-on'); }
      } else {
        reply.innerHTML = you + html + (ch.length ? '<div class="lsb-chips">' + ch.map(function (c) { return '<button class="lsb-btn" type="button" data-say="' + esc(c.ask) + '">' + esc(c.label) + '</button>'; }).join('') + '</div>' : '');
        reply.classList.add('is-on');
      }
      // he is about to move: get the menu out of his way
      var acts = Array.isArray(r.actions) ? r.actions : [];
      if (acts.some(function (a) { return a && MOVES.test(a.type) && !(/^care:/.test(String(r.intent || '')) && /^(walkTo|point|show|highlight)$/.test(a.type)); })) close();
    },
    caption: function (text, o) {
      o = o || {};
      captionOf = o.of || null;
      var n = ++sayN;
      showBubble(tourHead() + '<p>' + esc(text) + '</p>' + tourCtl);
      var ms = Math.max(1800, (o.ms || 2000) + 2200);
      setTimeout(function () { if (n === sayN) hideBubbleSoon(0); }, ms);
    },
    menu: function (on) { if (on) open(); else close(); },
    listening: function (st) {
      st = st || {};
      var live = st.state === 'listening' || st.state === 'hearing';
      talkBtn.classList.toggle('is-on', live);
      talkBtn.textContent = live ? 'Listening…' : 'Talk';
      heard.textContent = st.interim ? '“' + st.interim + '”' : '';
    },
    tour: function (st) {
      if (!st) { setTourCtl(null); orb.classList.remove('is-busy'); hideBubbleSoon(1200); return; }
      setTourCtl(st);
      if (st.waitingForUser || bub.classList.contains('is-on')) showBubble(tourHead() + '<p>' + esc(st.say || '') + '</p>' + tourCtl);
    },
    busy: function (on) { orb.classList.toggle('is-busy', !!on); },
    hide: function () { close(); park(); }
  };
  // links and buttons inside a reply card: [data-luca-act] runs the action, [data-luca-ask] asks
  reply.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-luca-act],[data-luca-ask],[data-say]') : null; if (!el || !Dir()) return;
    e.preventDefault(); e.stopPropagation();
    if (el.hasAttribute('data-say')) { handle(el.getAttribute('data-say'), 'chip'); return; }
    if (el.hasAttribute('data-luca-ask')) { handle(el.getAttribute('data-luca-ask'), 'chip'); return; }
    var a = null; try { a = JSON.parse(el.getAttribute('data-luca-act')); } catch (x) { a = null; }
    if (a && a.type) Dir().run([a]);
  });

  var stub = { body: body, ui: ui, open: open, close: close, handle: handle, park: park };
  W.LucaStub = stub;
  moveTo({ x: vw() - SZ - 24, y: vh() - SZ - 36 }, 0).then(park);
  (function reg(n) {
    var dr = Dir();
    if (dr) {
      dr.register({ persona: persona(), body: body, ui: ui });
      // a real shell registering later would take over: keep the stub's while the shells are hidden
      var again = 0;
      if (!SHOW_SHELLS) dr.on('register', function () { if (dr.shell && dr.shell.body !== body && ++again < 5) setTimeout(function () { dr.register({ persona: persona(), body: body, ui: ui }); }, 0); });
      if (!W.LucaLoader) tourFromUrl();
      return;
    }
    var ag = A();
    if (!ag) { if (n < 40) setTimeout(function () { reg(n + 1); }, 100); return; }
    ag.register(body); hookTours();
    // a real shell registering later would take the body: keep the stub's while the shells are hidden
    if (!SHOW_SHELLS) ag.on('register', function () { if (ag.body !== body) setTimeout(function () { if (ag.body !== body) ag.register(body); }, 0); });
    tourFromUrl();
  })(0);
  function tourFromUrl() {
    var m = /[?&#]tour=([a-z]+)/.exec(HREF), mode = (/[?&#]mode=(show|guide)/.exec(HREF) || [])[1] || 'show';
    if (m && T()) setTimeout(function () { if (!T().active) T().start(m[1], { mode: mode }); }, 900);
  }
})();

/* The Grey · Luca loader
 *
 * One <script src="../luca/luca.js"></script> on any page loads Luca, in this order (round 2b contract):
 *   1. luca-brain.js          (window.LucaBrain: the shared brain)
 *   2. voice/manifest.js      (window.LUCA_VOICE_BANK: the ElevenLabs clip bank; skipped with ?bank=test, where
 *                              luca-voice.js loads lab/test-bank/manifest.js itself)
 *   3. luca-voice.js          (window.LucaVoice: clips, the silent mime, the mic)
 *   4. luca-agent.js          (window.LucaAgent: finds, walks to, points at and taps things on the page)
 *   5. luca-tours.js          (window.LucaTours: guided tours, page tips)
 *   6. luca-director.js       (window.LucaDirector: the one executor; the shell registers with it)
 *   7. luca-<n>/luca-<n>.css + luca-<n>/luca-<n>.js   (the chosen shell: window.Luca)
 *      or, with ?stub=1, lab/body-stub.js (the lab's stand-in body: an orb that walks the page)
 * Modules already on the page are not loaded twice. Scripts are inserted together with async=false, so they download in
 * parallel and run in order.
 *
 * Which Luca: ?luca=1|2 in the URL (remembered), else localStorage['grey.v1.luca'] (JSON string "1"/"2"), else "1".
 * Switching: window.dispatchEvent(new CustomEvent('grey:luca-switch', {detail: {n: 2}})) stores the choice and reloads.
 * Asking from a link: ?ask=<question> (in the query or after the hash, e.g. #/vendor/apex?ask=Is%20this%20legit)
 * asks once the shell has registered, then drops the parameter from the address bar. With the director the shell decides
 * whether the answer opens its panel (legacy shells: the panel opens). LucaLoader.pending {ask, tour} holds a linked
 * question or tour until it runs, so LucaDirector.greet() doesn't start a greeting that would be cut off. The page routers may
 * strip hash parameters before this file runs, so the question is read from the address captured when this file
 * starts, the original navigation URL (performance 'navigation' entry), and any later in-page #...?ask= link.
 * The question goes through LucaDirector.ask(q, {via: 'url'}) once a shell has registered (legacy shells without the
 * director: window.Luca.ask).
 * Tours from a link: ?tour=<id>&mode=show|guide starts LucaTours once the shell registered and the gate is clear.
 * Page gates: while html[data-gate="open"] (C's research-use gate), the question waits until the gate is accepted
 * ('grey:gate' {open:false} on window, Grey 'gate:accepted', or the attribute going away).
 *
 * Vanilla JS, relative URLs, no globals besides window.LucaLoader. Safe to include twice.
 */
(function () {
  'use strict';
  if (window.LucaLoader) return;

  var KEY = 'grey.v1.luca';
  var CHOICES = ['1', '2'];

  // where this file lives, so the page can sit anywhere (site/a/, site/b/, the cover, a demo page)
  var me = document.currentScript || (function () { var s = document.getElementsByTagName('script'); for (var i = s.length - 1; i >= 0; i--) if (/luca\.js(\?|#|$)/.test(s[i].src)) return s[i]; return null; })();
  var base = me && me.src ? me.src.replace(/[^\/]*([?#].*)?$/, '') : 'luca/';

  var START_HREF = (function () { try { return String(location.href); } catch (e) { return ''; } })();
  var NAV_HREF = (function () { try { var n = performance.getEntriesByType('navigation')[0]; return n && n.name ? String(n.name) : ''; } catch (e) { return ''; } })();
  function paramsOf(href, out) {
    out = out || {};
    var add = function (q) { (q || '').replace(/^[?#]/, '').split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); var k, v; try { k = decodeURIComponent((i < 0 ? kv : kv.slice(0, i)).replace(/\+/g, ' ')); v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { return; } if (!k || (k in out)) return; out[k] = v; });
    };
    try {
      var hi = href.indexOf('#'), before = hi < 0 ? href : href.slice(0, hi), hash = hi < 0 ? '' : href.slice(hi);
      var si = before.indexOf('?'); if (si >= 0) add(before.slice(si + 1));
      var qi = hash.indexOf('?'); if (qi >= 0) add(hash.slice(qi + 1));
    } catch (e) { /* odd URL */ }
    return out;
  }
  function params() {
    var out = {};
    try { paramsOf(String(location.href), out); } catch (e) { /* file:// or sandbox */ }
    paramsOf(START_HREF, out);
    // the navigation entry only describes this document's own load (same path), never an older page
    if (NAV_HREF && NAV_HREF.split('#')[0].split('?')[0] === START_HREF.split('#')[0].split('?')[0]) paramsOf(NAV_HREF, out);
    return out;
  }
  function readStore() { try { var v = localStorage.getItem(KEY); return v == null ? null : String(JSON.parse(v)); } catch (e) { return null; } }
  function writeStore(n) { try { localStorage.setItem(KEY, JSON.stringify(String(n))); } catch (e) { /* private mode */ } }

  var p = params();
  var choice = CHOICES.indexOf(String(p.luca)) >= 0 ? String(p.luca) : null;
  if (choice) writeStore(choice); else choice = readStore();
  if (CHOICES.indexOf(choice) < 0) choice = '1';

  // ---- loading, in order
  var stub = p.stub === '1' || p.stub === 'true';
  function loadScript(src) {
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = src; s.async = false;
      s.onload = function () { resolve(true); };
      s.onerror = function () { resolve(false); };
      (document.head || document.documentElement).appendChild(s);
    });
  }
  function loadCss(href) {
    return new Promise(function (resolve) {
      if (document.querySelector('link[data-luca-css]')) return resolve(true);
      var l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = href; l.setAttribute('data-luca-css', choice);
      l.onload = function () { resolve(true); };
      l.onerror = function () { resolve(false); };
      (document.head || document.documentElement).appendChild(l);
    });
  }
  var shell = 'luca-' + choice + '/luca-' + choice;
  // [global it defines, file]: every missing one is inserted now (async=false keeps the order), the shell last
  var MODULES = [
    ['LucaBrain', 'luca-brain.js'],
    ['LUCA_VOICE_BANK', p.bank === 'test' ? null : 'voice/manifest.js'],
    ['LucaVoice', 'luca-voice.js'],
    ['LucaAgent', 'luca-agent.js'],
    ['LucaTours', 'luca-tours.js'],
    ['LucaDirector', 'luca-director.js']
  ];
  var loads = MODULES.map(function (m) {
    if (!m[1] || window[m[0]] !== undefined) return Promise.resolve(true);
    var pr = loadScript(base + m[1]);
    if (m[0] === 'LucaBrain') pr = pr.then(function (ok) { try { if (window.LucaBrain && window.LucaBrain.injectCss) window.LucaBrain.injectCss(); } catch (e) { /* no DOM */ } return ok; });
    return pr;
  });
  var shellLoad = stub ? (window.LucaStub ? Promise.resolve(true) : loadScript(base + 'lab/body-stub.js'))
    : Promise.all([loadCss(base + shell + '.css'), loadScript(base + shell + '.js')]);
  var ready = Promise.all(loads.concat([shellLoad])).then(function () { return true; });

  // ---- switching between the two Lucas
  function urlWith(n) {
    var u = location.href.split('#'), path = u[0], hash = u.length > 1 ? '#' + u.slice(1).join('#') : '';
    path = path.replace(/([?&])luca=[^&]*(&|$)/, function (m, a, b) { return b ? a : ''; }).replace(/[?&]$/, '');
    hash = hash.replace(/([?&])ask=[^&]*(&|$)/, function (m, a, b) { return b ? a : ''; }).replace(/[?&]$/, '');
    return path + (path.indexOf('?') >= 0 ? '&' : '?') + 'luca=' + n + hash;
  }
  function switchTo(n) {
    n = String(n);
    if (CHOICES.indexOf(n) < 0) return;
    writeStore(n);
    if (n === choice) return;
    try { location.replace(urlWith(n)); } catch (e) { location.reload(); }
  }
  window.addEventListener('grey:luca-switch', function (ev) { switchTo(ev && ev.detail && ev.detail.n); });

  // ---- ?ask=<question>: open Luca and ask once the shell is mounted
  function dropAskParam() {
    try {
      var u = location.href.replace(/([?&])ask=[^&#]*(&)?/g, function (m, a, b) { return b ? a : ''; }).replace(/[?&](#|$)/, '$1');
      if (u !== location.href && history.replaceState) history.replaceState(history.state, '', u);
    } catch (e) { /* sandboxed */ }
  }
  function gateOpen() {
    try { return document.documentElement.getAttribute('data-gate') === 'open'; } catch (e) { return false; }
  }
  // resolves once no page gate is up: the C research-use gate (or any future one) must be accepted first
  function whenGateClear() {
    return new Promise(function (resolve) {
      if (!gateOpen()) return resolve();
      var done = false, mo = null, iv = null;
      var finish = function () {
        if (done || gateOpen()) return;
        done = true;
        try { window.removeEventListener('grey:gate', onGate); } catch (e) { /* ignore */ }
        try { if (mo) mo.disconnect(); } catch (e) { /* ignore */ }
        clearInterval(iv);
        setTimeout(resolve, 250);   // let the gate's closing transition and the shell's greeting land first
      };
      var onGate = function (ev) { if (!ev || !ev.detail || ev.detail.open === false) setTimeout(finish, 0); };
      window.addEventListener('grey:gate', onGate);
      try { if (window.Grey && typeof window.Grey.on === 'function') window.Grey.on('gate:accepted', function () { setTimeout(finish, 0); }); } catch (e) { /* no core */ }
      try { mo = new MutationObserver(finish); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-gate'] }); } catch (e) { /* old browser */ }
      iv = setInterval(finish, 500);
    });
  }
  // resolves once a shell registered with the director (true), or after ~10 s without one (false: a legacy shell)
  function whenRegistered() {
    return ready.then(function () {
      return new Promise(function (resolve) {
        var tries = 0;
        (function check() {
          var Dr = window.LucaDirector;
          if (Dr && Dr.registered && document.readyState !== 'loading') return resolve(true);
          // a shell that mounted without registering (an older build) gets the question after ~3 s; nothing at all: 10 s
          var L = window.Luca, mounted = L && typeof L.ask === 'function' && (L.__shell || L.__booted || L.__scout);
          if (++tries >= (mounted ? 30 : 100)) return resolve(false);
          setTimeout(check, 100);
        })();
      });
    });
  }
  // a linked question or tour that is about to run: LucaDirector.greet() stays quiet meanwhile, so the greeting isn't
  // started and then cut off by "On it!" (or the tour's first line) a moment later
  var pending = { ask: null, tour: null };
  var asked = {};
  function runAsk(question) {
    question = String(question || '').trim().slice(0, 300);
    if (!question || (asked[question] && Date.now() - asked[question] < 3000)) return;
    asked[question] = Date.now();
    pending.ask = question;
    whenRegistered().then(function (viaDirector) {
      if (viaDirector) {
        dropAskParam();
        whenGateClear().then(function () {
          setTimeout(function () {   // let the shell finish its first paint
            // the shell decides whether the answer opens its panel (an html card does; "take me to..." doesn't)
            try { window.LucaDirector.ask(question, { via: 'url' }); } catch (e) { /* director busy */ }
            pending.ask = null;
          }, 350);
        });
        return;
      }
      var tries = 0;
      (function attempt() {
        var L = window.Luca;
        var mounted = L && typeof L.ask === 'function' && document.readyState !== 'loading';
        if (mounted) {
          dropAskParam();
          whenGateClear().then(function () {
            setTimeout(function () {   // let the shell finish its first paint and greeting
              try { if (typeof L.open === 'function' && !(typeof L.isOpen === 'function' && L.isOpen())) L.open(); L.ask(question); } catch (e) { /* shell not ready */ }
              pending.ask = null;
            }, 350);
          });
          return;
        }
        if (++tries < 100) setTimeout(attempt, 100);   // up to ~10s
        else pending.ask = null;
      })();
    });
  }
  runAsk(p.ask);

  // ---- ?tour=<id>&mode=show|guide: start a tour once the shell registered and the gate is clear
  function dropParams(names) {
    try {
      var u = location.href;
      names.forEach(function (n) { u = u.replace(new RegExp('([?&])' + n + '=[^&#]*(&)?', 'g'), function (m, a, b) { return b ? a : ''; }); });
      u = u.replace(/[?&](#|$)/, '$1');
      if (u !== location.href && history.replaceState) history.replaceState(history.state, '', u);
    } catch (e) { /* sandboxed */ }
  }
  function runTour(id, mode) {
    id = String(id || '').trim().toLowerCase();
    if (!id) return;
    pending.tour = id;
    whenRegistered().then(function () { return whenGateClear(); }).then(function () {
      var T = window.LucaTours;
      if (!T || typeof T.start !== 'function' || T.active) { pending.tour = null; return; }
      dropParams(['tour', 'mode']);
      setTimeout(function () {   // after the shell has settled (and walked in)
        try { if (!T.active) T.start(id, { mode: mode === 'guide' ? 'guide' : 'show' }); } catch (e) { /* unknown tour */ }
        pending.tour = null;
      }, 1200);
    });
  }
  runTour(p.tour, p.mode);
  // an in-page link like <a href="#/vendor/apex?ask=Is%20this%20legit">: hashchange carries the new URL even if a router rewrites it
  window.addEventListener('hashchange', function (ev) {
    var h = ev && ev.newURL ? String(ev.newURL) : String(location.href), qi = h.indexOf('#');
    if (qi < 0 || h.indexOf('ask=', qi) < 0) return;
    var q = paramsOf('x' + h.slice(qi)).ask;
    if (q) runAsk(q);
  });

  window.LucaLoader = { choice: choice, base: base, ready: ready, switchTo: switchTo, stub: stub, pending: pending, version: '1.3.0' };
})();

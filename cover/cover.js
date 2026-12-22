/* The Grey · concept cover. No dependencies. Uses window.GREY_SHOTS (cover/shots/manifest.js, written by
   tools/capture.py) for preview images, and window.Grey (shared core) for live numbers and Luca's answers.
   Everything degrades: no shots -> drawn placeholders; no Grey -> the static copy in the HTML; no stage.html -> a
   glowing placeholder. */
(function () {
  'use strict';

  var doc = document, root = doc.documentElement;
  function mq(q) { return window.matchMedia ? window.matchMedia(q) : { matches: false, addEventListener: function () {} }; }
  function onMq(m, fn) { if (m.addEventListener) m.addEventListener('change', fn); else if (m.addListener) m.addListener(fn); }
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PHONE = mq('(max-width: 680px)');
  var ONECOL = mq('(max-width: 1020px)');   // hero is one column: the Luca strip moves under the headline
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var MAN = window.GREY_SHOTS || { files: {} };
  var FILES = MAN.files || {};
  var STAMP = MAN.captured ? '?v=' + encodeURIComponent(MAN.captured) : '';
  var NAMES = { a: 'Elevated', b: 'Obsidian', c: 'Storefront' };

  function $(s, el) { return (el || doc).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shot(key) { var f = FILES[key]; return f ? { src: 'cover/shots/' + f.src + STAMP, w: f.w, h: f.h } : null; }
  function store(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } return null; }

  /* ---------- drawn placeholder screens ---------- */
  function mock(opt, device) {
    var ph = device === 'phone';
    var h = '<span class="mock mock--' + opt + (ph ? ' mock--phone' : '') + '" aria-hidden="true">';
    if (opt === 'c') h += '<i class="mk-ribbon"></i>';
    h += '<i class="mk-nav"><i class="mk-logo"></i><i class="mk-links"></i><i class="mk-cta"></i></i>';
    if (opt === 'a') h += '<img class="mk-art" src="cover/img/molecule.webp" alt="" loading="lazy" decoding="async">';
    if (opt === 'b') h += '<i class="mk-globe"></i><i class="mk-arc"></i><i class="mk-glow g1"></i><i class="mk-glow g2"></i><i class="mk-glow g3"></i>';
    if (opt === 'c') h += '<i class="mk-hero-vial"><i class="vial vial-body"></i><i class="vial vial-label"></i><i class="vial vial-cap"></i></i>';
    h += '<i class="mk-h1"></i><i class="mk-h2"></i><i class="mk-p"></i><i class="mk-btn"></i><i class="mk-btn2"></i>';
    if (opt !== 'c') h += '<i class="mk-search"></i>';
    if (opt === 'a') h += '<i class="mk-cards"><i></i><i></i><i></i></i>';
    if (opt === 'b') h += '<i class="mk-board"></i>';
    if (opt === 'c') h += '<i class="mk-chips"></i><i class="mk-shop"><i></i><i></i><i></i><i></i></i>';
    if (!ph) h += '<em class="mock-note">Illustration</em>';
    return h + '</span>';
  }

  /* ---------- fill preview slots ---------- */
  function fillSlots() {
    $$('[data-mock]').forEach(function (el) {
      var opt = el.getAttribute('data-mock');
      var dev = el.getAttribute('data-device') || 'desktop';
      var full = el.getAttribute('data-full') && shot(el.getAttribute('data-full'));
      var s = shot(el.getAttribute('data-shot'));
      var eager = !!el.closest('.hero');
      var alt = '';
      if (full) {
        el.innerHTML = '<img class="is-full" src="' + esc(full.src) + '" alt="' + esc(alt) + '" width="' + full.w + '" height="' + full.h + '" loading="lazy" decoding="async">';
      } else if (s) {
        el.innerHTML = '<img class="is-viewport" src="' + esc(s.src) + '" alt="' + esc(alt) + '" width="' + s.w + '" height="' + s.h + '"' + (eager ? '' : ' loading="lazy"') + ' decoding="async">';
      } else {
        el.innerHTML = mock(opt, dev);
      }
      var img = el.querySelector('img.is-full, img.is-viewport');
      if (img) img.addEventListener('error', function onErr() {
        // one quiet retry (flaky hosts), then the drawn placeholder
        if (!img.dataset.retried) { img.dataset.retried = '1'; var u = img.getAttribute('src'); setTimeout(function () { img.src = u + (u.indexOf('?') < 0 ? '?' : '&') + 'r=1'; }, 600); return; }
        img.removeEventListener('error', onErr);
        el.innerHTML = mock(opt, dev);
      });
    });
  }

  /* ---------- selected direction (drives every "open in" link) ---------- */
  var opt = (function () { var s = store('grey.cover.opt'); return /^[abc]$/.test(s) ? s : 'a'; })();
  function lucaPref() { try { var v = JSON.parse(localStorage.getItem('grey.v1.luca')); return String(v) === '2' ? '2' : '1'; } catch (e) { return '1'; } }
  function hrefFor(o, route, query) { return o + '/index.html' + (query ? '?' + query : '') + (route || '#/home'); }

  function applyOpt(next, animate) {
    if (next) { opt = next; store('grey.cover.opt', opt); }
    $$('[data-set-opt]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-set-opt') === opt ? 'true' : 'false'); });
    $$('[data-opt-letter]').forEach(function (el) { el.textContent = 'Option ' + opt.toUpperCase(); });
    $$('[data-opt-href]').forEach(function (a) { a.href = hrefFor(opt, a.getAttribute('data-opt-href')); a.setAttribute('aria-label', 'Open Option ' + opt.toUpperCase() + ', ' + NAMES[opt]); });
    $$('a[data-route]').forEach(function (a) {
      var q = a.getAttribute('data-ask');
      a.href = hrefFor(opt, a.getAttribute('data-route'), q ? 'luca=' + lucaPref() + '&ask=' + encodeURIComponent(q) : '');
    });
    $$('.ask').forEach(function (card) {
      var q = card.getAttribute('data-ask'), r = card.getAttribute('data-route');
      $$('.ask-btn', card).forEach(function (b) {
        var n = b.getAttribute('data-n');
        b.href = hrefFor(opt, r, 'luca=' + n + '&ask=' + encodeURIComponent(q));
        b.setAttribute('aria-label', 'Ask Luca ' + n + ' in Option ' + opt.toUpperCase() + ': ' + q);
      });
    });
    $$('[data-luca-open]').forEach(function (a) { a.href = hrefFor(opt, '#/home', 'luca=' + a.getAttribute('data-luca-open')); });
    $$('.say-go').forEach(function (a) { a.setAttribute('aria-label', 'Try it in Option ' + opt.toUpperCase() + ': Luca takes you to the vetted vendors'); });
    cmpRender(animate);
  }
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-set-opt]');
    if (b) applyOpt(b.getAttribute('data-set-opt'), true);
  });

  /* ---------- before / after ---------- */
  var cmpEl = $('#cmp'), view = $('#cmp-view'), handle = $('#cmp-handle');
  var cmp = { page: 'home', dev: mq('(max-width: 560px)').matches ? 'phone' : 'desktop', pos: 50 };
  var PAGES = {
    home: { url: 'thegrey.io', route: '#/home', label: 'home page', cap: 'Same promise, a sharper first screen: live market data and Luca up front.' },
    vendors: { url: 'thegrey.io/vendors', route: '#/vendors', label: 'vendor directory', cap: 'Filters that answer instantly, and Grey Scores you can read at a glance.' },
    vendor: { url: 'thegrey.io/vendors/apex-peptide-labs', route: '#/vendor/apex-peptide-labs', label: 'vendor page (Apex Peptide Labs)', cap: 'A six-part Grey Score breakdown, and every listing with its lab report and an Add to Bid List.' },
    bid: { url: 'thegrey.io/bidding', route: '#/bidding', label: 'live bid room', cap: 'From an explainer to a live bid room: bids land as they arrive, compare, decline, accept.',
      ask: 'Put 50 Retatrutide 10mg and 20 BPC-157 on a bid list and send it to the top 5 vendors', open: 'Watch a live bid' }
  };
  function setPos(p, fromUser) {
    if (fromUser) sweepStop = true;
    cmp.pos = Math.max(0, Math.min(100, p));
    cmpEl.style.setProperty('--pos', cmp.pos + '%');
    var r = Math.round(cmp.pos);
    handle.setAttribute('aria-valuenow', String(r));
    handle.setAttribute('aria-valuetext', r + '% today, ' + (100 - r) + '% Option ' + opt.toUpperCase());
    if (cmp.pos < 14) cmpEl.setAttribute('data-low', ''); else cmpEl.removeAttribute('data-low');
    if (cmp.pos > 86) cmpEl.setAttribute('data-high', ''); else cmpEl.removeAttribute('data-high');
  }
  function cmpRender(animate) {
    if (!cmpEl) return;
    var P = PAGES[cmp.page];
    var bimg = $('#cmp-before-img');
    bimg.src = 'cover/img/staging-' + cmp.page + '-' + cmp.dev + '.jpg';
    bimg.width = cmp.dev === 'phone' ? 585 : 1440; bimg.height = cmp.dev === 'phone' ? 1266 : 900;
    bimg.alt = 'Today\u2019s staging site: ' + P.label + (cmp.dev === 'phone' ? ' on a phone' : '');
    var s = shot(opt + '-' + cmp.page + '-' + cmp.dev);
    var after = $('#cmp-after');
    after.innerHTML = s
      ? '<img src="' + esc(s.src) + '" alt="Option ' + opt.toUpperCase() + ', ' + NAMES[opt] + ': ' + esc(P.label) + '" width="' + s.w + '" height="' + s.h + '" decoding="async">'
      : '<span class="mock-wrap">' + mock(opt, cmp.dev) + '</span>';
    var aimg = after.querySelector('img');
    if (aimg) aimg.addEventListener('error', function () { if (!aimg.dataset.retried) { aimg.dataset.retried = '1'; var u = aimg.getAttribute('src'); aimg.src = u + (u.indexOf('?') < 0 ? '?' : '&') + 'r=1'; } }, { once: true });
    $('#cmp-tag-r').textContent = 'Option ' + opt.toUpperCase() + ' \u00b7 ' + (s ? NAMES[opt] : NAMES[opt] + ' (illustration)');
    $('.cmp-url-l', cmpEl).textContent = P.url;
    $('#cmp-cap').textContent = P.cap;
    var open = $('#cmp-open');
    // the "after" shot of Bidding is a live bid board, so its link asks Luca to build and send that same bid
    open.href = hrefFor(opt, P.route, P.ask ? 'luca=' + lucaPref() + '&ask=' + encodeURIComponent(P.ask) : '');
    $('#cmp-open-label').textContent = P.open || 'Open this screen';
    open.setAttribute('aria-label', P.ask ? P.open + ' in Option ' + opt.toUpperCase() + ': Luca builds the Bid List and sends it to the top 5 vendors'
      : 'Open the ' + P.label + ' in Option ' + opt.toUpperCase());
    cmpEl.setAttribute('data-device', cmp.dev);
    $$('[data-cmp-page]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-cmp-page') === cmp.page ? 'true' : 'false'); });
    $$('[data-cmp-dev]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-cmp-dev') === cmp.dev ? 'true' : 'false'); });
    setPos(cmp.pos);
    if (animate && !reduce) { view.classList.remove('cmp-fade'); void view.offsetWidth; view.classList.add('cmp-fade'); }
  }
  var dragging = false, sweepStop = false;
  if (cmpEl) {
    $$('[data-cmp-page]').forEach(function (b) { b.addEventListener('click', function () { cmp.page = b.getAttribute('data-cmp-page'); cmpRender(true); }); });
    $$('[data-cmp-dev]').forEach(function (b) { b.addEventListener('click', function () { cmp.dev = b.getAttribute('data-cmp-dev'); cmpRender(true); }); });
    var fromX = function (x) { var r = view.getBoundingClientRect(); setPos((x - r.left) / r.width * 100, true); };
    // Mouse/pen: press anywhere to move the line. Touch: the handle drags at once; elsewhere the line only follows a
    // clearly sideways drag (> 8px, more across than down), so a vertical scroll that starts on the image never moves it.
    var pend = null;
    function startDrag(e) {
      dragging = true; pend = null; cmpEl.classList.add('is-drag');
      try { view.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      fromX(e.clientX);
    }
    view.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      if (e.pointerType === 'mouse' || e.pointerType === 'pen' || handle.contains(e.target)) {
        startDrag(e);
        if (e.pointerType === 'mouse') e.preventDefault();
        handle.focus({ preventScroll: true });
      } else pend = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    view.addEventListener('pointermove', function (e) {
      if (dragging) { fromX(e.clientX); return; }
      if (!pend || e.pointerId !== pend.id) return;
      var dx = Math.abs(e.clientX - pend.x), dy = Math.abs(e.clientY - pend.y);
      if (dy > 8 && dy >= dx) { pend = null; return; }
      if (dx > 8 && dx > dy) startDrag(e);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { view.addEventListener(t, function () { dragging = false; pend = null; cmpEl.classList.remove('is-drag'); }); });
    handle.addEventListener('keydown', function (e) {
      var k = e.key, step = e.shiftKey ? 10 : 2, p = cmp.pos;
      if (k === 'ArrowLeft' || k === 'ArrowDown') p -= step;
      else if (k === 'ArrowRight' || k === 'ArrowUp') p += step;
      else if (k === 'PageDown') p -= 10; else if (k === 'PageUp') p += 10;
      else if (k === 'Home') p = 0; else if (k === 'End') p = 100;
      else return;
      e.preventDefault(); setPos(p, true);
    });
  }
  function sweep() {   // one gentle hint that the divider moves
    if (reduce || sweepStop) return;
    var keys = [[0, 50], [900, 26], [2000, 74], [2900, 50]], t0 = null;
    function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function frame(ts) {
      if (sweepStop) return;
      if (t0 == null) t0 = ts;
      var t = ts - t0, i = 1;
      while (i < keys.length - 1 && t > keys[i][0]) i++;
      var a = keys[i - 1], b = keys[i], k = Math.min(1, (t - a[0]) / (b[0] - a[0]));
      setPos(a[1] + (b[1] - a[1]) * ease(Math.max(0, k)));
      if (t < keys[keys.length - 1][0]) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- option cards: hover to scroll the whole home page ---------- */
  function wireCards() {
    $$('.opt').forEach(function (card) {
      var v = $('.frame-view', card), img = v && $('img.is-full', v), prev = $('.opt-preview', card);
      if (!img || !prev) return;
      card.classList.add('has-full');
      function go() {
        if (reduce) return;
        var dist = img.getBoundingClientRect().height - v.getBoundingClientRect().height;
        if (dist <= 8) return;
        var dur = Math.min(16, Math.max(3.5, dist / 240));
        img.style.transition = 'transform ' + dur.toFixed(2) + 's cubic-bezier(.45,.05,.4,1)';
        img.style.transform = 'translateY(' + (-dist).toFixed(0) + 'px)';
        card.classList.add('is-scrolling');
      }
      function back() {
        img.style.transition = 'transform .9s cubic-bezier(.2,.8,.2,1)';
        img.style.transform = 'translateY(0)';
        card.classList.remove('is-scrolling');
      }
      prev.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') go(); });
      prev.addEventListener('pointerleave', back);
    });
  }

  /* ---------- hero: shuffle the three screens ---------- */
  var CYCLE = 4600;
  var onShuffle = [];
  function heroStack() {
    var stack = $('#stack'), cards = $$('.stack-card'), legend = $$('.stack-legend [data-front]');
    if (cards.length !== 3 || !stack) return;
    var art = $('.hero-art'), paused = false, visible = true, timer = null, busy = false;
    stack.style.setProperty('--cycle', CYCLE / 1000 + 's');
    function byPos() { return cards.slice().sort(function (a, b) { return a.getAttribute('data-pos') - b.getAttribute('data-pos'); }); }
    function sync() {
      var front = byPos()[0].getAttribute('data-opt');
      legend.forEach(function (b) {
        var on = b.getAttribute('data-front') === front;
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        var bar = $('.lg-bar', b);   // restart the progress line
        if (on && bar) { bar.style.display = 'none'; void bar.offsetWidth; bar.style.display = ''; }
      });
    }
    function order(list) {   // list[0] = front
      list.forEach(function (c, i) { c.setAttribute('data-pos', String(i)); });
      sync();
    }
    function bringToFront(key) {
      var cur = byPos(), pick = cards.filter(function (c) { return c.getAttribute('data-opt') === key; })[0];
      if (!pick || cur[0] === pick || busy) return;
      var rest = cur.filter(function (c) { return c !== pick; });
      var old = cur[0];
      if (reduce) { order([pick].concat(rest)); return; }
      busy = true;
      old.classList.add('is-leaving');
      // the others step forward first; the old front slips to the back while it is faded out
      setTimeout(function () {
        order([pick].concat(rest.filter(function (c) { return c !== old; })).concat([old]));
        setTimeout(function () { old.classList.remove('is-leaving'); busy = false; }, 420);
      }, 260);
    }
    function next() {
      if (paused || !visible || doc.hidden) return;
      bringToFront(byPos()[1].getAttribute('data-opt'));
      onShuffle.forEach(function (fn) { fn(); });
    }
    function restart() { clearInterval(timer); if (!reduce) timer = setInterval(next, CYCLE); }
    legend.forEach(function (b) {
      b.addEventListener('click', function () { bringToFront(b.getAttribute('data-front')); restart(); });
    });
    function setPaused(p) { paused = p; stack.classList.toggle('is-paused', p); }
    art.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') setPaused(true); });
    art.addEventListener('pointerleave', function () { setPaused(false); });
    art.addEventListener('focusin', function () { setPaused(true); });
    art.addEventListener('focusout', function () { setPaused(false); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(art);
    if (!reduce) stack.classList.add('is-auto');
    sync();
    restart();
  }


  /* ---------- hero: Luca walks the floor under the stack (phones: under the headline) ----------
     Two transparent stage iframes in one strip; the shown one cross-fades on every shuffle of the stack (wide screens)
     or on its own timer (phones, where the stack sits below the fold). Mounted after load, only if stage.html exists. */
  function heroLuca() {
    var slots = $$('[data-hero-luca]');
    if (!slots.length) return;
    var frames = [], slot = null, on = '1', timer = null, visible = true, ok = null;
    var NAMES_L = { '1': ['Luca 1', 'Concierge'], '2': ['Luca 2', 'Scout'] };
    function want() { return $('[data-hero-luca="' + (ONECOL.matches ? 'phone' : 'desk') + '"]'); }
    function caption(n, animate) {
      slots.forEach(function (sl) {
        sl.setAttribute('data-on', n);
        var nm = $('.hl-name', sl); if (!nm) return;
        var set = function () { nm.innerHTML = '<b>' + NAMES_L[n][0] + '</b> ' + NAMES_L[n][1]; nm.classList.remove('is-swap'); };
        if (animate && !reduce) { nm.classList.add('is-swap'); setTimeout(set, 300); } else set();
      });
    }
    function show(n, animate) {
      on = n;
      frames.forEach(function (f) { f.classList.toggle('is-on', f.getAttribute('data-n') === n); });
      caption(n, animate);
    }
    function swap() { if (frames.length && visible && !doc.hidden) show(on === '1' ? '2' : '1', true); }
    function mount() {
      var s = want();
      if (!s || s === slot) return;
      frames.forEach(function (f) { f.remove(); });
      frames = []; slot = s;
      var st = $('.hl-stage', slot);
      ['1', '2'].forEach(function (n) {
        var f = doc.createElement('iframe');
        f.src = 'luca/luca-' + n + '/stage.html';
        f.title = 'Luca ' + n + ', ' + NAMES_L[n][1] + ': animated preview';
        f.setAttribute('data-n', n);
        f.setAttribute('aria-hidden', 'true');
        f.setAttribute('tabindex', '-1');
        f.setAttribute('scrolling', 'no');
        f.setAttribute('allowtransparency', 'true');
        f.addEventListener('load', function () { f.classList.add('is-loaded'); });
        st.appendChild(f);
        frames.push(f);
      });
      show(on, false);
      clearInterval(timer); timer = null;
      if (slot.closest('.hero-art')) { if (onShuffle.indexOf(swap) < 0) onShuffle.push(swap); }
      else if (!reduce) timer = setInterval(swap, CYCLE + 800);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(slot);
      }
    }
    function start() {
      var probe = window.fetch ? fetch('luca/luca-1/stage.html', { method: 'HEAD', cache: 'no-store' }) : Promise.reject();
      probe.then(function (r) {
        if (!r.ok) throw new Error('missing');
        ok = true; mount();
        onMq(ONECOL, function () {   // one column <-> two: move the strip (only on a real breakpoint change)
          var s = want(); if (s && s !== slot) { onShuffle = onShuffle.filter(function (fn) { return fn !== swap; }); mount(); }
        });
      }).catch(function () { slots.forEach(function (sl) { sl.classList.add('is-missing'); }); });
    }
    if (doc.readyState === 'complete') setTimeout(start, 120);
    else window.addEventListener('load', function () { setTimeout(start, 120); });
    caption(on, false);
  }

  /* ---------- in-page anchors glide (programmatic scrollTo stays instant for tools) ---------- */
  function anchors() {
    doc.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      var id = a.getAttribute('href').slice(1), t = id ? doc.getElementById(id) : null;
      if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      if (history.replaceState) history.replaceState(null, '', '#' + id);
      var f = t.matches('main, section, article') ? t : null;
      if (f) { if (!f.hasAttribute('tabindex')) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
    });
  }

  /* ---------- hero: the molecule drifts with the cursor and the scroll ---------- */
  function molecule() {
    var m = $('.hero-molecule'), hero = $('.hero');
    if (!m || reduce) return;
    var tx = 0, ty = 0, x = 0, y = 0, running = true, t0 = performance.now();
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      tx = (e.clientX / innerWidth - .5) * 2; ty = (e.clientY / innerHeight - .5) * 2;
    }, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { running = es[0].isIntersecting; if (running) requestAnimationFrame(tick); }).observe(hero);
    function tick(now) {
      if (!running) return;
      x += (tx - x) * .05; y += (ty - y) * .05;
      var t = (now - t0) / 1000, sy = Math.min(scrollY, 900);
      m.style.setProperty('--mx', (x * -22 + Math.sin(t * .5) * 6).toFixed(2) + 'px');
      m.style.setProperty('--my', (y * -16 + Math.cos(t * .4) * 8 + sy * .18).toFixed(2) + 'px');
      m.style.setProperty('--mr', (x * 5 + Math.sin(t * .3) * 2).toFixed(2) + 'deg');
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- Luca stages (iframes if the files exist) ---------- */
  function stages() {
    $$('.stage[data-stage]').forEach(function (st) {
      var url = st.getAttribute('data-stage'), n = st.getAttribute('data-n'), done = false;
      function mount() {
        if (done) return; done = true;
        var probe = window.fetch ? fetch(url, { method: 'HEAD', cache: 'no-store' }) : Promise.reject();
        probe.then(function (r) {
          if (!r.ok) throw new Error('missing');
          var f = doc.createElement('iframe');
          f.src = url;
          f.title = 'Luca ' + n + ', ' + (n === '1' ? 'Concierge' : 'Scout') + ': animated preview';
          f.setAttribute('loading', 'lazy');
          f.setAttribute('scrolling', 'no');
          f.setAttribute('allowtransparency', 'true');
          f.addEventListener('load', function () { f.classList.add('is-loaded'); st.classList.add('has-frame'); });
          st.appendChild(f);
        }).catch(function () { st.classList.add('is-missing'); });
      }
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); mount(); } }, { rootMargin: '400px 0px' });
        io.observe(st);
      } else mount();
    });
  }

  /* ---------- live numbers + Luca's answers from the shared core ---------- */
  function liveData() {
    var G = window.Grey;
    if (!G || !G.fmt) return;
    var f = G.fmt;
    try {
      var listings = G.vendors().reduce(function (s, v) { return s + v.listings.length; }, 0);
      var sub = $('[data-stat="sub"]');
      if (sub) sub.textContent = G.vendors().length + ' vendors, ' + G.compounds().length + ' compounds, ' + listings + ' listings and ' + G.data.coas.length + ' lab reports';
    } catch (e) { /* keep static */ }
    try {
      var m = G.bidList.match([{ compound: 'Retatrutide', size: '10mg', qty: 50 }, { compound: 'BPC-157', size: '10mg', qty: 20 }]);
      var floor = G.SCORE_FLOOR || 5;
      var okV = m.vendors.filter(function (x) { return !x.belowFloor; });
      var low = m.vendors.slice().sort(function (x, y) { return x.total - y.total; })[0];
      if (okV.length && low) {
        var skipped = m.vendors.length - okV.length;
        $('[data-answer="bid"]').innerHTML = '<b>' + m.vendors.length + ' vendors</b> stock both in 10mg' +
          (skipped ? '; ' + skipped + ' sit under Grey Score ' + esc(f.score(floor)) + ' and are skipped' : ', all at Grey Score ' + esc(f.score(floor)) + ' or better') +
          '. Lowest list total: <b>' + esc(f.usd0(low.total)) + '</b> (' + esc(low.vendor.name) + '). Luca sends it to the ' + Math.min(5, okV.length) + ' best-value vendors and their bids land live.';
      }
    } catch (e) { /* keep static */ }
    try {
      var bt = G.bestTested('Tirzepatide', 3);
      if (bt.length && bt[0].coa) {
        var a = bt[0], b = bt[1];
        var t = '<b>' + esc(a.vendor.name) + '</b>: ' + esc(a.purity) + '% purity on its demo report from ' + esc(a.coa.lab) + '.';
        if (b && b.coa) t += b.purity === a.purity ? ' ' + esc(b.vendor.name) + ' ties at ' + esc(b.purity) + '% (' + esc(b.coa.lab) + ').' : ' Next: ' + esc(b.vendor.name) + ' at ' + esc(b.purity) + '%.';
        $('[data-answer="tested"]').innerHTML = t;
      }
    } catch (e) { /* keep static */ }
    try {
      var c = G.cheapest('Retatrutide');
      if (c) $('[data-answer="cheapest"]').innerHTML = '<b>' + esc(c.vendor) + '</b> at <b>' + esc(f.mg(c.price_mg)) + '</b> on the ' + esc(c.size) + ' vial, in stock, lab report from ' + esc(c.coa) + '.';
    } catch (e) { /* keep static */ }
    try {
      var top = G.rankedVendors()[0];
      $$('[data-route-top-vendor]').forEach(function (a) { a.setAttribute('data-route', '#/vendor/' + top.slug); });
    } catch (e) { /* keep static */ }
  }

  /* ---------- reveals, counters, header, scrollspy ---------- */
  function reveals() {
    var hero = $('.hero');
    var els = $$('[data-reveal]');
    if (!('IntersectionObserver' in window) || reduce) {
      els.forEach(function (e) { e.classList.add('in'); }); if (hero) hero.classList.add('in'); return;
    }
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (hero) hero.classList.add('in'); }); });
    // reveal once the block's top clears the bottom 10% of the screen, whatever its height (a ratio threshold left the
    // tall "What Luca does" block blank for ~250px of scrolling on phones)
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        e.target.classList.add('in');
        var car = e.target.closest('[data-carousel]');   // cards in a swipe row come in together
        if (car) $$('[data-reveal]', car).forEach(function (x) { io.unobserve(x); x.classList.add('in'); });
        if (e.target.id === 'cmp') setTimeout(sweep, 500);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });
    els.forEach(function (e) { io.observe(e); });
  }
  function header() {
    var top = $('.top'), links = $$('.nav a'), hero = $('.hero');
    function clearOnHero() {   // back on the hero: no section link stays underlined
      if (!hero) return;
      if (scrollY < hero.offsetTop + hero.offsetHeight - innerHeight * .45) links.forEach(function (a) { a.classList.remove('is-on'); });
    }
    function onScroll() { top.classList.toggle('is-stuck', scrollY > 40); clearOnHero(); }
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    if (!('IntersectionObserver' in window)) return;
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { links.forEach(function (a) { a.classList.remove('is-on'); }); var a = map[e.target.id]; if (a) a.classList.add('is-on'); }
      });
      clearOnHero();
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(map).forEach(function (id) { var s = doc.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- phones: swipe rows (directions, Luca's questions) get dots; "What's new" folds away ---------- */
  function carousels() {
    $$('[data-carousel]').forEach(function (row) {
      var dots = $('[data-dots-for="' + row.getAttribute('data-carousel') + '"]');
      var items = Array.prototype.slice.call(row.children);
      if (!dots || items.length < 2) return;
      dots.setAttribute('role', 'group');
      dots.setAttribute('aria-label', { opts: 'Directions', demos: 'Live demos' }[row.getAttribute('data-carousel')] || 'Questions');
      dots.innerHTML = items.map(function (it, i) {
        var t = $('.opt-title, .ask-tag, .demo-t', it);
        return '<button type="button" aria-label="Show ' + esc(t ? t.textContent : 'card ' + (i + 1)) + '"></button>';
      }).join('');
      var btns = $$('button', dots);
      function active() {
        var r = row.getBoundingClientRect(), best = 0, bd = 1e9;
        items.forEach(function (it, i) { var d = Math.abs(it.getBoundingClientRect().left - r.left - parseFloat(getComputedStyle(row).paddingLeft || 0)); if (d < bd) { bd = d; best = i; } });
        btns.forEach(function (b, i) { b.setAttribute('aria-current', i === best ? 'true' : 'false'); });
      }
      btns.forEach(function (b, i) {
        b.addEventListener('click', function () {
          var it = items[i], pad = parseFloat(getComputedStyle(row).paddingLeft || 0);
          row.scrollTo({ left: it.offsetLeft - pad, behavior: reduce ? 'auto' : 'smooth' });
        });
      });
      var raf = 0;
      row.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; active(); }); }, { passive: true });
      function sync() { var on = row.scrollWidth > row.clientWidth + 4; dots.hidden = !on; if (on) active(); }
      addEventListener('resize', sync);
      sync();
    });
  }
  function disclosures() {
    var ds = $$('.opt-more');
    function sync() {
      ds.forEach(function (d) {
        var s = $('summary', d);
        if (!PHONE.matches) { d.open = true; if (s) s.setAttribute('tabindex', '-1'); }
        else { d.open = false; if (s) s.removeAttribute('tabindex'); }
      });
    }
    ds.forEach(function (d) {
      var s = $('summary', d);
      if (s) s.addEventListener('click', function (e) { if (!PHONE.matches) e.preventDefault(); });   // a plain heading on wider screens
    });
    onMq(PHONE, sync);
    sync();
  }

  function captured() {
    var el = $('[data-captured]');
    if (!el || !MAN.captured) return;
    var d = new Date(MAN.captured);
    if (isNaN(d)) return;
    el.textContent = 'Prepared for The Grey, December 2026. Preview images captured ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + '.';
  }

  /* ---------- What Luca does: the vignettes play only while the strip is on screen; "Sound on" shows only once the
     studio voice clips exist (luca/voice/manifest.js is a placeholder with no ids until they are recorded) ---------- */
  function lucaDoes() {
    var box = $('.does');
    if (!box) return;
    if ('IntersectionObserver' in window && !reduce) {
      new IntersectionObserver(function (es) { box.classList.toggle('is-live', es[0].isIntersecting); }, { rootMargin: '60px 0px' }).observe(box);
    } else box.classList.add('is-live');
    var note = $('[data-voice-note]');
    if (note && bankClips(window.LUCA_VOICE_BANK) > 0) note.setAttribute('data-voice', 'live');
  }
  /* recorded studio clips in a bank: tools/build_voice.py writes personas[n].ids as a map {id: {text, ms}} (an array is
     accepted too). The lab's test bank (tones, bank.test) is not a studio voice, so it never turns "Sound on" on. */
  function bankClips(bank) {
    var clips = 0;
    try {
      if (!bank || bank.test) return 0;
      var ps = bank.personas || {};
      Object.keys(ps).forEach(function (k) {
        var ids = ps[k] && ps[k].ids;
        if (!ids || typeof ids !== 'object') return;
        clips += typeof ids.length === 'number' ? ids.length : Object.keys(ids).length;
      });
    } catch (e) { return 0; }
    return clips;
  }

  /* ---------- go ---------- */
  fillSlots();
  liveData();
  applyOpt(null, false);
  wireCards();
  disclosures();
  carousels();
  heroStack();
  heroLuca();
  anchors();
  molecule();
  stages();
  reveals();
  header();
  captured();
  lucaDoes();
  root.classList.add('is-ready');
})();

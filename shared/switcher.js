/* The Grey concept preview: option + Luca switcher (bottom-left pill, expands upward).
   Lives in a shadow root so option CSS can't reach it (and it can't reach option CSS).
   - Direction: A Elevated · B Obsidian · C Storefront. Switching keeps the current hash route (same canonical
     routes in every option) and the ?luca= choice if the page was opened with one.
   - Luca: 1 Concierge · 2 Scout. Stores localStorage['grey.v1.luca'] = JSON "1"|"2", strips ?luca/&ask from the URL,
     dispatches window CustomEvent 'grey:luca-switch' {detail:{n:"1"|"2"}} (luca.js reloads); reloads itself if
     luca.js is absent or doesn't reload within a moment. The visitor keeps their place: whatever they were reading
     (the heat map, a checkout section) is back on the same spot of the screen after the reload.
   - Back to cover.
   Dark theme when GreyPage.option === 'b' (or the path is /b/). Keyboard: Enter/Space opens, Esc closes and returns
   focus, Tab moves through, focus leaving closes. API for tests and Luca: window.GreySwitcher.{open, close, toggle, state, ground}.
   Luca: the host carries data-luca-avoid (BRIEF fix round C1) and its rect covers the pill plus the open panel (the panel
   sits in flow above the pill), so the shells can read one rect. Opening or closing fires window 'grey:layout'.
   The closed pill never rests on page content: over text, a control or a suggestion row it folds to its round mark,
   and when even the mark would cover something it tucks into a slim handle at the left edge. Hover, keyboard focus or
   opening brings the full pill back. */
(function () {
  'use strict';
  if (window.GreySwitcher) return;

  var me = document.currentScript && document.currentScript.src;
  var ROOT = me ? me.replace(/shared\/switcher\.js.*$/, '') : '../';
  var LS_KEY = 'grey.v1.luca';

  var OPTIONS = [
    { key: 'a', name: 'Elevated', desc: 'Today\u2019s Figma, perfected' },
    { key: 'b', name: 'Obsidian', desc: 'A private exchange, in the dark' },
    { key: 'c', name: 'Storefront', desc: 'Compound-first store' }
  ];
  var LUCAS = [
    { n: '1', name: 'Concierge', desc: 'Walks and climbs' },
    { n: '2', name: 'Scout', desc: 'Walks and flies' }
  ];

  function currentOption() {
    var gp = window.GreyPage;
    if (gp && /^[abc]$/.test(gp.option)) return gp.option;
    var m = /\/([abc])\/(?:index\.html)?$/.exec(location.pathname);
    return m ? m[1] : null;
  }
  function params() { try { return new URLSearchParams(location.search); } catch (e) { return null; } }
  function currentLuca() {
    var p = params(), q = p && p.get('luca');
    if (q === '1' || q === '2') return q;
    try { var v = JSON.parse(localStorage.getItem(LS_KEY)); if (String(v) === '1' || String(v) === '2') return String(v); } catch (e) { /* ignore */ }
    return '1';
  }
  function optionHref(key) {
    var p = params(), q = p && p.get('luca');
    var search = (q === '1' || q === '2') ? '?luca=' + q : '';
    return ROOT + key + '/index.html' + search + (location.hash || '');
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var host, sr, wrap, pill, panel, isOpen = false, built = false;

  function chevron() { return '<svg class="gsw-chev" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M3 7.5 6 4.5l3 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }
  function check() { return '<svg class="gsw-check" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }
  function mark() { return '<span class="gsw-mark" aria-hidden="true"><svg viewBox="0 0 70 70" width="14" height="14"><path fill="currentColor" d="M48.1255 26.3992C47.6844 25.0152 47.0913 23.7757 46.346 22.6806C45.616 21.5703 44.7415 20.6274 43.7224 19.8517C42.7034 19.0608 41.5399 18.4601 40.2319 18.0494C38.9392 17.6388 37.5171 17.4335 35.9658 17.4335C33.3346 17.4335 30.962 18.1103 28.8479 19.4639C26.7338 20.8175 25.0608 22.8023 23.8289 25.4183C22.6122 28.019 22.0038 31.2053 22.0038 34.9772C22.0038 38.7643 22.6198 41.9658 23.8517 44.5817C25.0837 47.1977 26.7719 49.1825 28.9164 50.5361C31.0608 51.8897 33.5019 52.5665 36.2395 52.5665C38.7795 52.5665 40.9924 52.0494 42.8783 51.0152C44.7795 49.981 46.2472 48.5209 47.2814 46.635C48.3308 44.7338 48.8555 42.4981 48.8555 39.9278L50.6806 40.27H37.3118V34.4525H55.6768V39.7681C55.6768 43.692 54.8403 47.0989 53.1673 49.9886C51.5095 52.8631 49.2129 55.0837 46.2776 56.6502C43.3574 58.2167 40.0114 59 36.2395 59C32.0114 59 28.3004 58.0266 25.1065 56.0798C21.9278 54.1331 19.4487 51.3726 17.6692 47.7985C15.8897 44.2091 15 39.9506 15 35.0228C15 31.2966 15.5171 27.9506 16.5513 24.9848C17.5856 22.019 19.038 19.5019 20.9088 17.4335C22.7947 15.3498 25.0076 13.7605 27.5475 12.6654C30.1027 11.5551 32.8935 11 35.9202 11C38.4449 11 40.7947 11.3726 42.9696 12.1179C45.1597 12.8631 47.1065 13.9202 48.8099 15.289C50.5285 16.6578 51.9506 18.2852 53.076 20.1711C54.2015 22.0418 54.962 24.1179 55.3574 26.3992H48.1255Z"/></svg></span>'; }

  function build() {
    if (built || !document.body) return;
    built = true;
    host = document.createElement('div');
    host.id = 'grey-switcher-host';
    host.className = 'gsw-host';
    host.setAttribute('data-luca', 'switcher');
    host.setAttribute('data-luca-avoid', '');
    // works even if the page forgot the <link>: fixed + hidden until the shadow stylesheet is in
    host.style.position = 'fixed';
    host.style.zIndex = '8000';
    host.style.visibility = 'hidden';
    sr = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;

    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = ROOT + 'shared/switcher.css';
    function ready() { host.classList.add('is-ready'); host.style.visibility = ''; scheduleCover(); }
    link.addEventListener('load', ready);
    link.addEventListener('error', ready);
    setTimeout(ready, 2500);
    sr.appendChild(link);

    wrap = document.createElement('div');
    wrap.className = 'gsw';
    wrap.innerHTML =
      '<div class="gsw-panel" id="gsw-panel" role="dialog" aria-modal="false" aria-labelledby="gsw-title" hidden>' +
        '<div class="gsw-head">' + mark() +
          '<div class="gsw-head-txt"><div class="gsw-title" id="gsw-title">The Grey <span>Concept</span></div>' +
          '<div class="gsw-sub">Concept preview for The Grey \u00b7 demo data \u00b7 no orders taken</div></div>' +
          '<button type="button" class="gsw-x" aria-label="Close switcher"><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>' +
        '</div>' +
        '<div class="gsw-sec"><div class="gsw-label" id="gsw-l-opt">Direction<span class="gsw-hint">You stay on this page</span></div>' +
          '<ul class="gsw-opts" aria-labelledby="gsw-l-opt">' +
          OPTIONS.map(function (o) {
            return '<li><a class="gsw-opt" data-opt="' + o.key + '" href="#">' +
              '<span class="gsw-tile gsw-tile--' + o.key + '" aria-hidden="true">' + o.key.toUpperCase() + '</span>' +
              '<span class="gsw-opt-txt"><span class="gsw-opt-name">' + esc(o.name) + '</span><span class="gsw-opt-desc">' + esc(o.desc) + '</span></span>' +
              check() + '</a></li>';
          }).join('') + '</ul></div>' +
        '<div class="gsw-sec"><div class="gsw-label" id="gsw-l-luca">Luca</div>' +
          '<div class="gsw-seg" role="group" aria-labelledby="gsw-l-luca">' +
          LUCAS.map(function (l) {
            return '<button type="button" class="gsw-luca" data-luca-n="' + l.n + '" aria-pressed="false">' +
              '<span class="gsw-luca-n" aria-hidden="true">' + l.n + '</span><span class="gsw-luca-txt"><span class="gsw-luca-name">' + esc(l.name) + '</span>' +
              '<span class="gsw-luca-desc">' + esc(l.desc) + '</span></span></button>';
          }).join('') + '</div></div>' +
        '<a class="gsw-back" href="' + esc(ROOT + 'index.html') + '"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M9.5 3.5 5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>Back to cover</a>' +
      '</div>' +
      '<button type="button" class="gsw-pill" aria-expanded="false" aria-controls="gsw-panel">' + mark() +
        '<span class="gsw-brand">The Grey<i aria-hidden="true">\u00b7</i>Concept</span>' +
        '<span class="gsw-state"></span>' + chevron() +
      '</button>';
    sr.appendChild(wrap);
    document.body.appendChild(host);

    pill = wrap.querySelector('.gsw-pill');
    panel = wrap.querySelector('.gsw-panel');

    pill.addEventListener('click', function () { toggle(); });
    wrap.querySelector('.gsw-x').addEventListener('click', function () { close(true); });
    wrap.addEventListener('keydown', onKey);
    wrap.addEventListener('focusout', function (e) {
      if (!isOpen) return;
      var to = e.relatedTarget;
      if (to && (wrap.contains(to))) return;
      setTimeout(function () {
        var a = sr.activeElement;
        if (isOpen && !(a && wrap.contains(a))) close(false);
      }, 0);
    });
    document.addEventListener('pointerdown', function (e) {
      if (!isOpen) return;
      var path = e.composedPath ? e.composedPath() : [];
      if (path.indexOf(host) < 0) close(false);
    }, true);

    Array.prototype.forEach.call(wrap.querySelectorAll('.gsw-opt'), function (a) {
      a.addEventListener('click', function (e) {
        var k = a.getAttribute('data-opt');
        if (k === currentOption()) { e.preventDefault(); close(true); return; }
        a.href = optionHref(k);   // freshest hash at click time
      });
    });
    Array.prototype.forEach.call(wrap.querySelectorAll('.gsw-luca'), function (b) {
      b.addEventListener('click', function () { switchLuca(b.getAttribute('data-luca-n')); });
    });

    window.addEventListener('hashchange', refresh);
    if (window.Grey && window.Grey.on) window.Grey.on('page:change', refresh);
    window.addEventListener('load', refresh);
    // whoever asks for the other Luca (this switcher, Luca's own menu, a script), note the visitor's place first
    window.addEventListener('grey:luca-switch', notePlace);
    refresh();
    watchCover();
    restorePlace();
  }

  /* ---------- keep clear of page content ----------
     The pill is opaque, so it never rests on something the visitor reads or uses. Three resting states:
       0  clear ground under the whole pill: the full label pill;
       1  content under the label but not under the round mark: it folds to the mark (.is-compact);
       2  content under the mark too (A and B start their text 40-48px from the edge, phones at 18-20px): it tucks into
          a slim handle at the left edge (.is-tucked), clear of the text. Tapping or clicking the handle opens the panel.
     Content = glyphs of text, form controls and their labels, listbox and menu rows (search suggestions), anything inside
     a form, a [data-luca-avoid] layer or a [data-luca-noclick] block, other controls at least 22% covered, chart marks and
     meaningful images. Blank card padding and section backgrounds don't count, so the label stays up on clear ground.
     Folding and tucking happen at once; relaxing waits 350ms of clear ground, so a scroll past a line doesn't flicker.
     Hover, keyboard focus or opening brings the full pill back. Checked on scroll (throttled), resize, route and layout
     changes, and on a light interval for live content (bids landing, drawers, suggestion lists). */
  var level = 0, relaxTo = 0, relaxTimer = null, fullW = 0, unfoldedAt = 0;
  var coverRaf = 0, coverLast = 0, coverTimer = null, rng = null;
  var CTRL = 'button, input, select, textarea, label, summary, a[href], [role="button"], [role="link"], [role="option"], ' +
    '[role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [data-luca-avoid]';
  var FORMISH = 'input, select, textarea, label, [role="option"], [role="checkbox"], [role="radio"], [role="switch"], [role="menuitem"]';
  var LAYER = '[role="listbox"], [role="menu"], [role="dialog"], form, [data-luca-avoid], [data-luca-noclick]';
  var SKIP = '.l1-root, .l1-stage, .l2-root, [data-luca-skip]';
  function ovx(r, b) { return Math.min(r.right, b.R) - Math.max(r.left, b.L); }
  function ovy(r, b) { return Math.min(r.bottom, b.B) - Math.max(r.top, b.T); }
  function pageStack(x, y) {   // the page elements at a point, topmost first: not the switcher, not Luca's own layer
    var list = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [], out = [];
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e === host || e === document.documentElement || e === document.body || host.contains(e)) continue;
      if (e.closest && e.closest(SKIP)) continue;
      out.push(e);
    }
    return out;
  }
  function opaque(e) {   // does this element's own box hide what is painted under it? (then the look-through stops)
    var cs = getComputedStyle(e), bg = cs.backgroundColor || '', m = /rgba?\(([^)]*)\)/.exec(bg), a = 1;
    if (m) { var p = m[1].split(/[\s,\/]+/).filter(Boolean); a = p.length > 3 ? parseFloat(p[3]) : 1; } else if (bg === 'transparent') a = 0;
    return a > 0.85 || (cs.backgroundImage && cs.backgroundImage !== 'none');
  }
  function glyphsIn(el, b) {   // does the element's own text draw glyphs inside box b?
    rng = rng || document.createRange();
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType !== 3 || !/\S/.test(n.nodeValue)) continue;
      rng.selectNodeContents(n);
      var rs = rng.getClientRects();
      for (var i = 0; i < rs.length; i++) if (ovx(rs[i], b) > 1 && ovy(rs[i], b) > 2) return true;
    }
    return false;
  }
  function isContent(e, b) {   // e: a page element at a sampled point; b: the box the pill (or its mark) takes
    var c = e.closest ? e.closest(CTRL) : null;
    if (c) {
      var r = c.getBoundingClientRect(), ix = ovx(r, b), iy = ovy(r, b);
      if (ix > 2 && iy > 2) {
        if (c.matches(FORMISH) || c.hasAttribute('data-luca-avoid') || c.closest(LAYER)) return true;
        if ((ix * iy) / Math.max(1, r.width * r.height) >= 0.22) return true;
      }
    }
    if (glyphsIn(e, b)) return true;
    var tag = String(e.tagName || '').toLowerCase(), media = false;
    if (tag === 'svg') {   // a labelled chart or map as a whole, blank plot area included (C's dotted world map)
      media = !e.closest('[aria-hidden="true"]') && !!(e.getAttribute('aria-label') || e.getAttribute('role') === 'img' ||
        e.closest('[data-luca-figure], [role="img"], figure'));
    } else if (window.SVGElement && e instanceof SVGElement && tag !== 'g' && tag !== 'defs') {   // a chart mark, a map
      media = !!(e.closest('[data-luca-figure], [role="img"], figure') || !e.closest('[aria-hidden="true"]'));
    } else if (tag === 'img') media = !!e.getAttribute('alt');
    else if (tag === 'canvas') media = !!e.closest('[data-luca-figure]');
    if (!media) return false;
    var m = e.getBoundingClientRect();   // only if it reaches into this box (a product photo past the mark only folds the pill)
    return ovx(m, b) > 2 && ovy(m, b) > 2;
  }
  function groundLevel() {
    var ph = pill.getBoundingClientRect();
    if (!ph.height) return 0;
    // where the pill rests (the host is never transformed; the tucked handle is drawn off to the left of it) and its
    // full width, measured only when the label is fully out (not mid-transition)
    if (level === 0 && Date.now() - unfoldedAt > 450 && ph.width > 0) fullW = ph.width;
    var H = ph.height, L = host.getBoundingClientRect().left, T = ph.top, B = ph.bottom;
    // a breathing margin: text 10px beside or 4px above/below the pill counts as under it, so it never butts up
    // against a line (A's ticker label starts 1px past the round mark; A's COA card names 7px past it)
    var MX = 10, MY = 4, R = L + Math.max(fullW || ph.width, H);
    var mark = { L: L - MX, R: L + H + MX, T: T - MY, B: B + MY }, full = { L: L - MX, R: R + MX, T: T - MY, B: B + MY };
    // At each point, look down through see-through layers (a card's transparent full-size link or button sits on top of
    // its text: A's COA cards) until an element with an opaque background hides the rest.
    var ys = [T - 3, T + H * 0.25, T + H * 0.5, T + H * 0.75, B + 3], seen = [], lv = [], op = [], found = 0;
    for (var x = L - 3; x < full.R; x += 13) {
      if (found && x >= mark.R) return found;          // the mark's columns are done and clear: fold, don't tuck
      for (var k = 0; k < ys.length; k++) {
        var st = pageStack(x, ys[k]);
        for (var i = 0; i < st.length; i++) {
          var e = st[i], j = seen.indexOf(e);
          if (j < 0) {
            j = seen.push(e) - 1;
            lv[j] = isContent(e, mark) ? 2 : (isContent(e, full) ? 1 : 0);
            op[j] = opaque(e);
          }
          if (lv[j] === 2) return 2;
          if (lv[j] === 1) found = 1;
          if (op[j]) break;
        }
      }
    }
    return found;
  }
  function apply(n) {
    level = n;
    wrap.classList.toggle('is-compact', n >= 1);
    wrap.classList.toggle('is-tucked', n === 2);
    if (n === 0) unfoldedAt = Date.now();
  }
  function unfold() { clearTimeout(relaxTimer); relaxTimer = null; if (level) apply(0); }
  function setLevel(n) {
    if (n >= level) {   // fold or tuck at once
      clearTimeout(relaxTimer); relaxTimer = null;
      if (n !== level) apply(n);
      return;
    }
    relaxTo = n;          // relax only after a moment of clear ground
    if (!relaxTimer) relaxTimer = setTimeout(function () { relaxTimer = null; if (relaxTo < level) apply(relaxTo); }, 350);
  }
  function checkCover() {
    coverRaf = 0; coverLast = Date.now();
    if (!built || !host.classList.contains('is-ready') || document.hidden) return;
    if (isOpen) { unfold(); return; }
    try { setLevel(groundLevel()); } catch (e) { /* never let this break the page */ }
  }
  function scheduleCover() {
    if (coverRaf || !built) return;
    var wait = Math.max(0, 140 - (Date.now() - coverLast));
    coverRaf = 1;
    setTimeout(function () { requestAnimationFrame(checkCover); }, wait);
  }
  function watchCover() {
    window.addEventListener('scroll', scheduleCover, { passive: true, capture: true });
    window.addEventListener('resize', function () { fullW = 0; unfold(); unfoldedAt = Date.now(); setTimeout(scheduleCover, 500); });
    window.addEventListener('hashchange', function () { setTimeout(scheduleCover, 400); });
    window.addEventListener('grey:layout', function () { setTimeout(scheduleCover, 60); });
    // a suggestion list, a dropdown or a form opening under the pill (typing, focus) changes the ground without a scroll
    document.addEventListener('input', function () { setTimeout(scheduleCover, 260); }, true);
    document.addEventListener('focusin', function () { setTimeout(scheduleCover, 260); }, true);
    if (window.Grey && window.Grey.on) window.Grey.on('page:change', function () { setTimeout(scheduleCover, 400); });
    clearInterval(coverTimer);
    coverTimer = setInterval(scheduleCover, 900);   // live content (bids landing, drawers) moves under the pill
  }

  /* ---------- keep the visitor's place across a Luca switch ----------
     luca.js switches with location.replace(...?luca=n...), a fresh navigation, so the page would open at the top. Just
     before the switch we note what the visitor is reading: up to three anchors found at the reading line (an element
     with a canonical data-luca-figure / data-luca key, or an id) and where each sat on screen, plus the raw scroll
     offset. On the next load of the same page (within 20 s) we put the first anchor that exists back on the same spot:
     on the route's first render (before it paints) and a few times while images and Luca settle. Any wheel, touch, key
     or mouse press from the visitor ends it, so we never fight them. One shot: the note is removed when read. */
  var KEEP = 'grey.sw.keep', ANCHOR = ['data-luca-figure', 'data-luca', 'id'];
  function placeKey() {
    var h = (location.hash || '#/').replace(/([?&])ask=[^&]*&?/g, '$1').replace(/[?&]$/, '');
    return location.pathname.replace(/index\.html$/, '') + h;
  }
  function foreign(el) { return !el || el === host || !!(el.closest && el.closest(SKIP + ', #grey-switcher-host')); }
  function pinned(el) {   // inside a fixed or sticky layer (header, drawer, toast): scrolling doesn't move it
    for (var e = el; e && e !== document.body; e = e.parentElement) {
      var p = getComputedStyle(e).position;
      if (p === 'fixed' || p === 'sticky') return true;
    }
    return false;
  }
  function docTop(el) { var y = 0; for (var e = el; e; e = e.offsetParent) y += e.offsetTop || 0; return y; }   // layout only: no transforms
  function withKey(a, v) {
    if (a === 'id') { var one = document.getElementById(v); return one && !foreign(one) ? [one] : []; }
    return Array.prototype.filter.call(document.querySelectorAll('[' + a + ']'), function (x) { return x.getAttribute(a) === v && !foreign(x); });
  }
  function notePlace() {
    try {
      var line = Math.round(innerHeight * 0.32), xs = [0.5, 0.3, 0.7], out = [], seen = [];
      for (var i = 0; i < xs.length && out.length < 3; i++) {
        var list = document.elementsFromPoint(innerWidth * xs[i], line), e = null;
        for (var j = 0; j < list.length; j++) if (!foreign(list[j]) && list[j] !== document.documentElement && list[j] !== document.body) { e = list[j]; break; }
        if (!e || pinned(e)) continue;
        for (; e && e !== document.body && out.length < 3; e = e.parentElement) {
          if (seen.indexOf(e) >= 0) continue;
          seen.push(e);
          for (var k = 0; k < ANCHOR.length; k++) {
            var v = e.getAttribute && e.getAttribute(ANCHOR[k]);
            if (!v || e.offsetParent === null) continue;
            var idx = withKey(ANCHOR[k], v).indexOf(e);
            if (idx < 0) continue;
            out.push({ a: ANCHOR[k], v: v, i: idx, off: docTop(e) - Math.round(window.scrollY) });
            break;
          }
        }
      }
      sessionStorage.setItem(KEEP, JSON.stringify({ k: placeKey(), t: Date.now(), y: Math.round(window.scrollY), w: innerWidth, at: out }));
    } catch (err) { /* private mode, old browser: the page just opens at the top */ }
  }
  function restorePlace() {
    var rec = null;
    try { rec = JSON.parse(sessionStorage.getItem(KEEP) || 'null'); sessionStorage.removeItem(KEEP); } catch (err) { rec = null; }
    if (!rec || rec.k !== placeKey() || !(Date.now() - rec.t < 20000)) return;
    var done = false, timers = [], offChange = null;
    var INPUT = ['wheel', 'touchstart', 'keydown', 'mousedown'];
    function stop() {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      INPUT.forEach(function (t) { window.removeEventListener(t, stop, true); });
      if (offChange) offChange();
    }
    function target() {
      for (var i = 0; i < (rec.at || []).length; i++) {
        var a = rec.at[i], el = withKey(a.a, a.v)[a.i];
        if (el && el.getClientRects().length && el.offsetParent !== null) return docTop(el) - a.off;
      }
      return rec.w === innerWidth ? rec.y : null;
    }
    function go() {
      if (done) return;
      var t = target();
      if (t == null) return;
      var de = document.documentElement, max = Math.max(0, de.scrollHeight - innerHeight);
      t = Math.max(0, Math.min(max, Math.round(t)));
      if (Math.abs(window.scrollY - t) < 3) return;
      var sb = de.style.scrollBehavior;
      de.style.scrollBehavior = 'auto';          // pages may ask for smooth scrolling; this must be instant
      window.scrollTo(0, t);
      de.style.scrollBehavior = sb;
    }
    INPUT.forEach(function (t) { window.addEventListener(t, stop, true); });
    if (window.Grey && window.Grey.on) offChange = window.Grey.on('page:change', go);   // the route's first render
    window.addEventListener('load', go, { once: true });
    [0, 120, 300, 600, 1000, 1600, 2400, 3200].forEach(function (ms) { timers.push(setTimeout(go, ms)); });
    timers.push(setTimeout(stop, 3400));
  }

  function refresh() {
    if (!built) return;
    var opt = currentOption(), luca = currentLuca();
    var dark = opt === 'b';
    host.setAttribute('data-theme', dark ? 'dark' : 'light');
    wrap.setAttribute('data-theme', dark ? 'dark' : 'light');
    var o = OPTIONS.filter(function (x) { return x.key === opt; })[0];
    var l = LUCAS.filter(function (x) { return x.n === luca; })[0];
    wrap.querySelector('.gsw-state').innerHTML =
      (o ? '<b>' + o.key.toUpperCase() + '</b><span class="gsw-state-name">' + esc(o.name) + '</span><i aria-hidden="true">\u00b7</i>' : '') +
      '<span class="gsw-state-luca">Luca ' + luca + '</span>';
    pill.setAttribute('aria-label', 'Concept switcher: ' + (o ? 'Option ' + o.key.toUpperCase() + ' ' + o.name + ', ' : '') + 'Luca ' + luca + ' ' + (l ? l.name : ''));
    Array.prototype.forEach.call(wrap.querySelectorAll('.gsw-opt'), function (a) {
      var k = a.getAttribute('data-opt');
      a.href = optionHref(k);
      if (k === opt) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      var o2 = OPTIONS.filter(function (x) { return x.key === k; })[0];
      a.setAttribute('aria-label', 'Option ' + k.toUpperCase() + ', ' + o2.name + (k === opt ? ' (current)' : ''));
    });
    Array.prototype.forEach.call(wrap.querySelectorAll('.gsw-luca'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-luca-n') === luca ? 'true' : 'false');
    });
  }

  function layoutChanged() { try { window.dispatchEvent(new CustomEvent('grey:layout', { detail: { source: 'switcher', open: isOpen } })); } catch (e) { /* old browser */ } }

  function focusables() { return Array.prototype.slice.call(panel.querySelectorAll('a[href], button:not([disabled])')); }

  function open() {
    if (!built) build();
    if (isOpen) return;
    refresh();
    unfold();
    isOpen = true;
    host.style.zIndex = '9600';   // while open it sits above Luca (9000+), below gates/modals (9800+); closed it is 8000
    panel.hidden = false;
    wrap.classList.add('is-open');
    pill.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(function () { requestAnimationFrame(function () { wrap.classList.add('is-shown'); }); });
    layoutChanged();
    var cur = panel.querySelector('.gsw-opt[aria-current]') || focusables()[0];
    if (cur) setTimeout(function () { try { cur.focus({ preventScroll: true }); } catch (e) { cur.focus(); } }, 30);
  }
  function close(returnFocus) {
    if (!isOpen) return;
    isOpen = false;
    wrap.classList.remove('is-shown');
    pill.setAttribute('aria-expanded', 'false');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(function () { if (!isOpen) { panel.hidden = true; wrap.classList.remove('is-open'); host.style.zIndex = '8000'; layoutChanged(); scheduleCover(); } }, reduce ? 0 : 220);
    if (returnFocus) { try { pill.focus({ preventScroll: true }); } catch (e) { pill.focus(); } }
  }
  function toggle() { if (isOpen) close(true); else open(); }

  function onKey(e) {
    if (e.key === 'Escape' && isOpen) { e.preventDefault(); e.stopPropagation(); close(true); return; }
    if (!isOpen) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      var f = focusables(), i = f.indexOf(sr.activeElement);
      if (i < 0) return;
      e.preventDefault();
      var n = f[(i + (e.key === 'ArrowDown' ? 1 : -1) + f.length) % f.length];
      n.focus();
    }
  }

  function switchLuca(n) {
    if (n !== '1' && n !== '2') return;
    if (n === currentLuca()) { close(true); return; }
    try { localStorage.setItem(LS_KEY, JSON.stringify(n)); } catch (e) { /* private mode */ }
    // drop ?luca= (it would win over localStorage) and ?ask= (don't re-ask after the reload)
    try {
      var p = new URLSearchParams(location.search); p.delete('luca'); p.delete('ask');
      var qs = p.toString();
      history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    } catch (e) { /* ignore */ }
    refresh();
    wrap.classList.add('is-switching');
    var st = wrap.querySelector('.gsw-state'); if (st) st.textContent = 'Loading Luca ' + n + '\u2026';
    var leaving = false;
    window.addEventListener('pagehide', function () { leaving = true; }, { once: true });
    window.addEventListener('beforeunload', function () { leaving = true; }, { once: true });
    var hasLoader = !!document.querySelector('script[src*="luca/luca.js"]');
    try { window.dispatchEvent(new CustomEvent('grey:luca-switch', { detail: { n: n } })); } catch (e) { /* old browser */ }
    setTimeout(function () { if (!leaving) location.reload(); }, hasLoader ? 700 : 60);
  }

  function state() { return { option: currentOption(), luca: currentLuca(), open: isOpen, compact: level >= 1, tucked: level === 2, root: ROOT }; }

  window.GreySwitcher = { open: open, close: function () { close(true); }, toggle: toggle, state: state, refresh: refresh,
    ground: function () { return built ? groundLevel() : 0; } };   // what is under the closed pill now: 0 clear, 1 label, 2 mark

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();

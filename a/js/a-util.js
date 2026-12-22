/* The Grey · Option A "Elevated": shared helpers (icons, score rings, sparklines, reveals, parallax, count-ups).
   Everything hangs off window.GA so the page modules can share it. No dependencies besides window.Grey. */
(function () {
  'use strict';
  var G = window.Grey;
  var A = window.GA = window.GA || {};
  A.pages = A.pages || {};
  A.reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  A.hover = !!(window.matchMedia && matchMedia('(hover: hover)').matches);
  if (A.reduced) document.documentElement.classList.add('rm');
  var esc = A.esc = G.fmt.esc;
  var F = A.F = G.fmt;

  /* ---- icons (24px grid, stroke) ---- */
  var P = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowL: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    arrowUR: '<path d="M7 17 17 7M8.5 7H17v8.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    checkc: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.2 2.4 2.4 4.8-5"/>',
    shield: '<path d="M12 3.5 5 6v5.5c0 4.3 3 7.6 7 9 4-1.4 7-4.7 7-9V6l-7-2.5Z"/><path d="m9.2 12 2 2 3.8-4"/>',
    coa: '<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M14.5 3.5V7.5h4M9 11h6M9 14h3.5"/><circle cx="15" cy="17" r="2.2"/>',
    chart: '<path d="M4 19h16"/><path d="m5 15 4.5-4.5 3.5 3 6-6.5"/><path d="M15 7h4v4"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.6 3.5 5.4 3.5 8.5s-1.1 5.9-3.5 8.5c-2.4-2.6-3.5-5.4-3.5-8.5S9.6 6.1 12 3.5Z"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    truck: '<path d="M3.5 6.5h10v9h-10zM13.5 9.5h3.8l3.2 3.3v2.7h-7"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/>',
    card: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M3.5 10h17M7 14.5h3"/>',
    box: '<path d="m12 3.5 7.5 4v9L12 20.5l-7.5-4v-9z"/><path d="m4.5 7.5 7.5 4 7.5-4M12 11.5v9"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
    bag: '<path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    rows: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
    sparkle: '<path d="M12 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5Z"/><path d="M18.5 15.5c.3 1.6 1 2.3 2.5 2.5-1.5.3-2.2 1-2.5 2.5-.3-1.5-1-2.2-2.5-2.5 1.5-.2 2.2-.9 2.5-2.5Z"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    chevR: '<path d="m9 6 6 6-6 6"/>',
    eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.6"/>',
    flask: '<path d="M9.5 3.5h5M10.5 3.5v5.2L5.2 18a1.8 1.8 0 0 0 1.6 2.6h10.4a1.8 1.8 0 0 0 1.6-2.6l-5.3-9.3V3.5"/><path d="M7.5 14.5h9"/>',
    bolt: '<path d="M13 3.5 5.5 13.5H12l-1 7 7.5-10H12z"/>',
    layers: '<path d="m12 4 8.5 4.5L12 13 3.5 8.5z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5M3.5 16.5 12 21l8.5-4.5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
    filter: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
    gavel: '<path d="m13.5 4.5 6 6M11 7l6 6M12.2 5.8l-4.4 4.4 6 6 4.4-4.4"/><path d="m9.5 13.5-6 6"/>',
    trend: '<path d="m4 16 5-5 4 3.5 7-7.5"/><path d="M15 7h5v5"/>',
    trendDn: '<path d="m4 8 5 5 4-3.5 7 7.5"/><path d="M15 17h5v-5"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    star: '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
    building: '<path d="M4.5 20.5V5.5l8-2v17M12.5 8.5h7v12M8 8h1.5M8 11.5h1.5M8 15h1.5M15.5 12h1.5M15.5 15.5h1.5M3 20.5h18"/>',
    refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9"/><path d="M19.5 4v5h-5"/>',
    send: '<path d="M20.5 3.5 10 14M20.5 3.5 14 20.5l-4-6.5-6.5-4z"/>',
    dot: '<circle cx="12" cy="12" r="3"/>',
    ext: '<path d="M14 4.5h5.5V10M19.5 4.5 11 13M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
    pulse: '<path d="M3.5 12h4l2-5 4 10 2-5h5"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>'
  };
  A.icon = function (n, cls) { return '<svg class="i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (P[n] || P.dot) + '</svg>'; };
  A.starSvg = function (fill) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.6 2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4-3.9 5.6-.8z" fill="' + (fill === 1 ? 'currentColor' : fill === 0 ? 'none' : 'url(#halfstar)') + '" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>'; };
  A.stars = function (r) {
    var s = '';
    for (var i = 1; i <= 5; i++) s += A.starSvg(r >= i - 0.25 ? 1 : r >= i - 0.75 ? 0.5 : 0);
    return '<span class="stars" aria-hidden="true">' + s + '</span>';
  };

  /* ---- graded score colour: red → orange → amber → olive → green ---- */
  var STOPS = [[2.5, [6, 60, 45]], [4, [20, 72, 44]], [5, [36, 78, 38]], [6, [62, 52, 34]], [7, [140, 46, 33]], [10, [150, 60, 26]]];
  A.scoreColor = function (s) {
    s = Math.max(STOPS[0][0], Math.min(10, +s || 0));
    for (var i = 1; i < STOPS.length; i++) {
      if (s <= STOPS[i][0]) {
        var a = STOPS[i - 1], b = STOPS[i], t = (s - a[0]) / (b[0] - a[0]);
        return 'hsl(' + (a[1][0] + (b[1][0] - a[1][0]) * t).toFixed(0) + ' ' + (a[1][1] + (b[1][1] - a[1][1]) * t).toFixed(0) + '% ' + (a[1][2] + (b[1][2] - a[1][2]) * t).toFixed(0) + '%)';
      }
    }
    return 'hsl(150 60% 26%)';
  };
  /* ring(score, size, opts) size: xs|sm|md|lg */
  A.ring = function (score, size, opts) {
    opts = opts || {};
    var off = (100 - Math.max(0, Math.min(10, score)) * 10).toFixed(1);
    var lbl = 'Grey Score ' + F.score(score) + ' out of 10, ' + F.scoreLabel(score);
    return '<span class="ring ring--' + (size || 'sm') + '" style="--c:' + A.scoreColor(score) + ';--off:' + off + '" role="img" aria-label="' + lbl + '">' +
      (size === 'lg' ? '<span class="glow"></span>' : '') +
      '<svg viewBox="0 0 44 44" aria-hidden="true"><circle class="trk" cx="22" cy="22" r="19.5"/><circle class="bar" cx="22" cy="22" r="19.5" pathLength="100"/></svg>' +
      '<b>' + F.score(score) + '</b>' + (size === 'lg' ? '<small>/ 10</small>' : '') + '</span>';
  };
  A.band = function (score) { return '<span class="band" style="--c:' + A.scoreColor(score) + '">' + F.scoreLabel(score) + '</span>'; };
  A.avatar = function (v, cls) { return '<span class="avatar ' + (cls || '') + '" style="--h:' + (v.hue || 140) + '" aria-hidden="true">' + esc(v.initial || v.name.charAt(0)) + '</span>'; };

  /* ---- deterministic randomness + series for sparklines ---- */
  A.seed = function (str) { var x = 2166136261; for (var i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; } return function () { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; };
  A.series = function (key, n, from, to, vol) {
    var r = A.seed(key), out = [];
    for (var i = 0; i < n; i++) { var t = i / (n - 1); var base = from + (to - from) * (t * t * .35 + t * .65); out.push(base + (r() - .5) * vol * (i === n - 1 ? 0 : 1)); }
    return out;
  };
  /* spark(values, {w,h,color,id,area,dot}) -> inline SVG path with gradient area */
  var sparkN = 0;
  A.spark = function (vals, o) {
    o = o || {}; var w = o.w || 240, h = o.h || 70, pad = 4, id = 'sg' + (++sparkN);
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals); if (hi === lo) hi = lo + 1;
    var pts = vals.map(function (v, i) { return [pad + i * (w - pad * 2) / (vals.length - 1), pad + (1 - (v - lo) / (hi - lo)) * (h - pad * 2)]; });
    var d = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' L');
    // smooth with simple cardinal-ish curve
    var c = 'M' + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1);
    for (var i = 1; i < pts.length; i++) { var p0 = pts[i - 1], p1 = pts[i], mx = (p0[0] + p1[0]) / 2; c += ' C' + mx.toFixed(1) + ',' + p0[1].toFixed(1) + ' ' + mx.toFixed(1) + ',' + p1[1].toFixed(1) + ' ' + p1[0].toFixed(1) + ',' + p1[1].toFixed(1); }
    var last = pts[pts.length - 1], col = o.color || 'var(--green-2)';
    void d;
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" role="img" aria-label="' + esc(o.label || 'Trend line') + '">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".22"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>' +
      (o.area === false ? '' : '<path class="sa" d="' + c + ' L' + last[0].toFixed(1) + ',' + h + ' L' + pts[0][0].toFixed(1) + ',' + h + ' Z" fill="url(#' + id + ')"/>') +
      '<path class="sl" d="' + c + '" stroke="' + col + '" vector-effect="non-scaling-stroke"/>' +
      /* end dot: a zero-length round-capped stroke stays a true circle under preserveAspectRatio="none" */
      (o.dot === false ? '' : '<path class="sd" d="M' + last[0].toFixed(1) + ',' + last[1].toFixed(1) + ' h0.01" stroke="' + col + '" stroke-width="7" stroke-linecap="round" fill="none" vector-effect="non-scaling-stroke"/>') +
      '</svg>';
  };

  /* ---- small HTML helpers ---- */
  A.qty = function (v, min, sm) { return '<span class="qty' + (sm ? ' qty--sm' : '') + '" data-qty><button type="button" data-act="qty-dec" aria-label="Decrease quantity">' + A.icon('minus', 'i--sm') + '</button><input type="number" inputmode="numeric" min="' + (min || 1) + '" max="9999" value="' + (v || 1) + '" aria-label="Quantity"><button type="button" data-act="qty-inc" aria-label="Increase quantity">' + A.icon('plus', 'i--sm') + '</button></span>'; };
  A.secHead = function (title, side, opts) {
    opts = opts || {};
    return '<div class="sec-head"><h2 class="' + (opts.cls || 'd-l') + '" data-rv>' + title + '</h2>' + (side ? '<div class="sec-head__side" data-rv style="--i:1">' + side + '</div>' : '') + '</div>';
  };
  A.empty = function (title, text, actions, img) {
    return '<div class="empty" data-rv><div class="empty__art"><img src="img/' + (img || 'compliances-verified-vendor-img') + '.webp" alt="" loading="lazy"></div><h3>' + title + '</h3><p>' + text + '</p>' + (actions ? '<div class="row">' + actions + '</div>' : '') + '</div>';
  };
  A.coaMonth = function (l) { return l.coa ? 'COA ' + l.coa : 'No COA on file'; };
  A.moq = function (l) { return l.moq_n === 1 ? '1 vial' : String(l.moq || '').replace(/^1 vials$/, '1 vial'); };
  A.shipDays = function (v) { return v.ship_days[0] + '–' + v.ship_days[1] + ' days'; };
  A.payments = function (v) { return v.payments.split(' · ').map(function (p) { return p.replace(/\s*\(.*\)/, ''); }); };
  A.payShort = function (v) { return A.payments(v).map(function (p) { return p === 'Bank Wire' ? 'Bank wire' : p === 'Bitcoin' ? 'BTC' : p; }).join(' · '); };
  A.plural = F.plural;
  A.money = function (n) { return F.usd(n); };
  A.money0 = function (n) { return F.usd(n, 0); };
  A.when = function (ts) { return F.ago(ts); };
  /* C1: tell the Luca shells that an overlay or action bar opened/closed (again after the slide transition settles) */
  var layT = 0;
  A.layout = function () {
    try { window.dispatchEvent(new CustomEvent('grey:layout')); } catch (e) { /* old browsers */ }
    clearTimeout(layT); layT = setTimeout(function () { try { window.dispatchEvent(new CustomEvent('grey:layout')); } catch (e) { /* noop */ } }, 650);
  };
  A.vials = function (n) { return F.plural(n, 'vial'); };
  A.live = function (msg) { var el = document.getElementById('live'); if (!el) return; el.textContent = ''; setTimeout(function () { el.textContent = msg; }, 30); };

  /* ---- reveal / ring / count-up observer ---- */
  var io = null;
  function inview(el) {
    el.classList.add('is-in');
    if (el.hasAttribute('data-count')) countUp(el);
    el.querySelectorAll && el.querySelectorAll('[data-count]').forEach(function (c) { if (!c.__counted) countUp(c); });
  }
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); inview(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
  }
  A.observe = function (root) {
    root = root || document;
    var els = root.querySelectorAll('[data-rv], .ring, .spark, [data-count], .bars, .dimgrid, .pmeter, [data-inview]');
    els.forEach(function (el) {
      if (el.__obs) return; el.__obs = 1;
      if (A.reduced || !io) { inview(el); return; }
      io.observe(el);
    });
  };
  function countUp(el) {
    if (el.__counted) return; el.__counted = 1;
    var to = parseFloat(el.getAttribute('data-count')), dec = +(el.getAttribute('data-dec') || 0), pre = el.getAttribute('data-pre') || '', suf = el.getAttribute('data-suf') || '';
    var fmtN = function (n) { return pre + Number(n).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf; };
    if (A.reduced || isNaN(to)) { el.textContent = fmtN(to); return; }
    var t0 = performance.now(), dur = 1400;
    (function f(t) { var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4); el.textContent = fmtN(to * e); if (p < 1) requestAnimationFrame(f); })(t0);
  }
  A.countUp = countUp;

  /* ---- cursor parallax + scroll parallax for [data-depth] (glass molecules, floating cards) ---- */
  var mx = 0, my = 0, cx = 0, cy = 0, sy = window.scrollY, raf = 0, layers = [];
  A.parallax = function (root) {
    layers = Array.prototype.slice.call((root || document).querySelectorAll('[data-depth]'));
    if (!A.reduced) kick();
  };
  function kick() { if (!raf) raf = requestAnimationFrame(tickPar); }
  function tickPar() {
    raf = 0;
    cx += (mx - cx) * 0.07; cy += (my - cy) * 0.07;
    var y = window.scrollY, moving = Math.abs(mx - cx) > 0.001 || Math.abs(my - cy) > 0.001;
    for (var i = 0; i < layers.length; i++) {
      var el = layers[i]; if (!el.isConnected) continue;
      var d = parseFloat(el.getAttribute('data-depth')) || 0, s = parseFloat(el.getAttribute('data-scroll') || '0'), rot = parseFloat(el.getAttribute('data-rot') || '0');
      el.style.transform = 'translate3d(' + (cx * d * 40).toFixed(2) + 'px,' + (cy * d * 30 + y * s).toFixed(2) + 'px,0) rotate(' + (cx * rot).toFixed(2) + 'deg)';
    }
    if (moving) kick();
  }
  window.addEventListener('pointermove', function (e) {
    if (A.reduced || e.pointerType === 'touch') return;
    mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; kick();
  }, { passive: true });
  window.addEventListener('scroll', function () { if (!A.reduced && layers.length) kick(); }, { passive: true });

  /* ---- typewriter placeholder for search inputs ---- */
  A.typewriter = function (input, phrases, prefix) {
    if (!input) return function () {};
    prefix = prefix || '';
    if (A.reduced) { input.placeholder = prefix + phrases[0]; return function () {}; }
    var i = 0, j = 0, dir = 1, t = 0, alive = true;
    function step() {
      if (!alive || !input.isConnected) return;
      if (document.activeElement === input || input.value) { input.placeholder = prefix + phrases[i]; t = setTimeout(step, 900); return; }
      var p = phrases[i];
      j += dir; input.placeholder = prefix + p.slice(0, j) + (j < p.length ? '' : '');
      var wait = dir > 0 ? 55 + Math.random() * 60 : 26;
      if (dir > 0 && j >= p.length) { dir = -1; wait = 1900; }
      else if (dir < 0 && j <= 0) { dir = 1; i = (i + 1) % phrases.length; wait = 380; }
      t = setTimeout(step, wait);
    }
    t = setTimeout(step, 700);
    return function () { alive = false; clearTimeout(t); };
  };

  /* ---- FLIP reorder of keyed children ---- */
  A.flip = function (container, mutate) {
    var kids = Array.prototype.slice.call(container.children), first = {};
    kids.forEach(function (k) { if (k.dataset.key) first[k.dataset.key] = k.getBoundingClientRect(); });
    mutate();
    if (A.reduced) return;
    Array.prototype.slice.call(container.children).forEach(function (k) {
      var f = first[k.dataset.key]; if (!f) return;
      var l = k.getBoundingClientRect(), dx = f.left - l.left, dy = f.top - l.top;
      if (!dx && !dy) return;
      k.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.16,1,.3,1)' });
    });
  };

  /* ---- data helpers ---- */
  A.vendorCoas = function (v) { return G.coas({ vendor: v.slug }); };
  A.compoundOffers = function (c) { return G.listings({ compound: c }); };
  A.cstats = function (c) {
    var ls = G.listings({ compound: c }), inS = ls.filter(function (l) { return l.in_stock; });
    var pm = inS.map(function (l) { return l.price_mg; });
    var cs = G.coas({ compound: c });
    return { listings: ls, inStock: inS, min: pm.length ? Math.min.apply(null, pm) : c.min_price_mg, max: pm.length ? Math.max.apply(null, pm) : c.max_price_mg, avg: pm.length ? pm.reduce(function (s, x) { return s + x; }, 0) / pm.length : c.avg_price_mg, vendors: Object.keys(ls.reduce(function (o, l) { o[l.vendor_slug] = 1; return o; }, {})).length, stockVendors: Object.keys(inS.reduce(function (o, l) { o[l.vendor_slug] = 1; return o; }, {})).length, coas: cs, bestPurity: cs.length ? Math.max.apply(null, cs.map(function (x) { return x.purity; })) : null };
  };
  A.allPmRange = (function () { var lo = 99, hi = 0; G.vendors().forEach(function (v) { v.listings.forEach(function (l) { if (l.price_mg < lo) lo = l.price_mg; if (l.price_mg > hi) hi = l.price_mg; }); }); return [lo, hi]; })();
  A.rangebar = function (min, max, scaleLo, scaleHi) {
    var span = scaleHi - scaleLo || 1, l = (min - scaleLo) / span * 100, r = (max - scaleLo) / span * 100;
    return '<div class="rangebar" aria-hidden="true"><span class="rb-track"></span><span class="rb-span" style="left:' + l.toFixed(1) + '%;width:' + Math.max(2, r - l).toFixed(1) + '%"></span><span class="rb-lo" style="left:' + l.toFixed(1) + '%">' + F.usd(min) + '</span><span class="rb-hi" style="left:' + Math.max(l + 22, r).toFixed(1) + '%">' + F.usd(max) + '</span></div>';
  };
  /* An illustrative sample order so a cold demo of Track isn't empty. Built on the fly, never stored. */
  A.SAMPLE_ID = 'TG-SAMPLE';
  A.sampleOrder = function () {
    var items = [{ compound: 'BPC-157', size: '10mg', qty: 20 }, { compound: 'TB-500', size: '10mg', qty: 10 }];
    var m = G.bidList.match(items).vendors.filter(function (x) { return !x.belowFloor; })[0];
    var v = m ? m.vendor : G.rankedVendors('score')[0];
    var t0 = G.store.get('a.sample.t0', 0);
    if (!t0 || Date.now() - t0 > 3600000) { t0 = Date.now() - 95000; G.store.set('a.sample.t0', t0); }
    return { id: A.SAMPLE_ID, tracking: 'GR-SAMPLE-' + (v.country_code || 'US'), vendor: v.slug, vendorName: v.name, total: m ? +(m.total + 25).toFixed(2) : 0, lines: items, createdAt: t0, source: 'sample', sample: true };
  };
  A.orders = {
    all: function () { return G.store.get('a.orders', []); },
    save: function (o) { G.store.set('a.orders', o); },
    add: function (list) { var o = A.orders.all().concat(list); A.orders.save(o); return list; },
    find: function (id) {
      id = String(id || '').trim().toUpperCase();
      if (id === A.SAMPLE_ID) return A.sampleOrder();
      var hit = A.orders.all().filter(function (o) { return o.id.toUpperCase() === id || o.tracking.toUpperCase() === id; })[0];
      if (hit) return hit;
      var req = G.bids.all().filter(function (r) { return r.order && (r.order.id.toUpperCase() === id || r.order.tracking.toUpperCase() === id); })[0];
      if (req) {
        var bid = req.bids.filter(function (b) { return b.id === req.acceptedBid; })[0] || {};
        return { id: req.order.id, tracking: req.order.tracking, vendor: bid.vendor, vendorName: bid.vendorName, total: bid.total, lines: (bid.lines || []).map(function (l) { return { compound: l.compound, size: l.size, qty: l.qty }; }), createdAt: req.acceptedAt, source: 'bid', request: req.id };
      }
      return null;
    },
    every: function () {
      var a = A.orders.all().slice();
      G.bids.all().forEach(function (r) { if (r.order) { var o = A.orders.find(r.order.id); if (o) a.push(o); } });
      return a.sort(function (x, y) { return y.createdAt - x.createdAt; });
    }
  };
  /* Demo order stages advance with time so tracking feels alive (40 s per stage; "advance" button skips ahead). */
  A.STAGES = [
    ['Order placed', 'Request confirmed on The Grey'],
    ['Vendor confirmed', 'Vendor accepted and set payment terms'],
    ['Packed with lot COA', 'Each vial matched to its lot report'],
    ['Shipped', 'Handed to carrier with tracking'],
    ['In transit', 'Moving through the carrier network'],
    ['Delivered', 'Signed for at the lab address']
  ];
  /* reached milestones are done (check); the next one is "in progress" (pulse); nothing is both */
  A.tlState = function (i, stage) { return i <= stage ? ' is-done' : i === stage + 1 ? ' is-now' : ''; };
  A.stageOf = function (o) { var skip = G.store.get('a.skip.' + o.id, 0); return Math.min(5, Math.floor((Date.now() - o.createdAt) / 40000) + skip); };
})();

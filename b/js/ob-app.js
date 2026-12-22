/* Obsidian (option B) shell: helpers, hash router, window.GreyPage, header/tape/footer, Bid List + Cart drawers,
   the command bar (Cmd/Ctrl+K), toasts, popovers, reveal-on-scroll and delegated actions.
   Views live in ob-views-*.js and register on OB.views[route]. OB.start() runs from the last view file. */
(function () {
  'use strict';
  var G = window.Grey;
  var OB = window.OB = window.OB || {};
  if (!G) { console.error('Obsidian: Grey core missing'); return; }
  var F = G.fmt, esc = F.esc;
  OB.esc = esc; OB.views = OB.views || {};
  OB.reduced = function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  OB.$ = $; OB.$$ = $$;

  /* ================= data helpers ================= */
  var SYM = { 'retatrutide': 'RETA', 'tirzepatide': 'TIRZ', 'semaglutide': 'SEMA', 'cagrilintide': 'CAGR', 'aod-9604': 'AOD', '5-amino-1mq': '5AMQ', 'mots-c': 'MOTS',
    'bpc-157': 'BPC', 'tb-500': 'TB5', 'ghk-cu': 'GHK', 'kpv': 'KPV', 'cjc-1295': 'CJC', 'ipamorelin': 'IPAM', 'sermorelin': 'SERM', 'tesamorelin': 'TESA', 'hexarelin': 'HEXA',
    'selank': 'SLNK', 'semax': 'SMAX', 'dsip': 'DSIP', 'epithalon': 'EPTH', 'nad': 'NAD', 'nad-': 'NAD', 'thymosin-alpha-1': 'TA1', 'kisspeptin-10': 'KISS', 'melanotan-ii': 'MT2', 'pt-141': 'PT141' };
  OB.sym = function (c) { c = typeof c === 'string' ? G.compound(c) : c; if (!c) return '—'; return SYM[c.slug] || c.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase(); };
  function seeded(s) { var x = 7; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return function () { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
  OB.seeded = seeded;
  var statCache = {};
  /* cstats(compound) -> numbers for the board. series/chg are illustrative (30-day best ask), seeded per compound. */
  OB.cstats = function (c) {
    c = typeof c === 'string' ? G.compound(c) : c; if (!c) return null;
    if (statCache[c.slug]) return statCache[c.slug];
    var ls = G.listings({ compound: c }), inS = ls.filter(function (l) { return l.in_stock; });
    var best = inS.slice().sort(function (a, b) { return a.price_mg - b.price_mg; })[0] || null;
    var vset = {}; inS.forEach(function (l) { vset[l.vendor_slug] = G.vendor(l.vendor_slug); });
    var vs = Object.keys(vset).map(function (k) { return vset[k]; }).sort(function (a, b) { return b.grey_score - a.grey_score; });
    var coas = G.coas({ compound: c, status: 'Verified', sort: 'purity' });
    var r = seeded(c.slug), chg = +((r() * 10 - 5)).toFixed(1), end = c.min_price_mg, start = end / (1 + chg / 100), N = 30, series = [];
    for (var i = 0; i < N; i++) { var t = i / (N - 1), base = start + (end - start) * t, wob = (r() - 0.5) * end * 0.035 * Math.sin(t * Math.PI); series.push(+(base + wob).toFixed(2)); }
    series[N - 1] = end;
    var st = { c: c, sym: OB.sym(c), best: best, topVendor: vs[0] || null, topScore: vs[0] ? vs[0].grey_score : null, purity: coas[0] ? coas[0].purity : c.best_purity,
      spreadPct: c.min_price_mg ? (c.max_price_mg - c.min_price_mg) / c.min_price_mg * 100 : 0, inStock: inS.length, offers: ls.length, vendors: c.vendor_count,
      series: series, chg: chg, coaCount: G.coas({ compound: c }).length };
    statCache[c.slug] = st; return st;
  };
  OB.scoreChip = function (g, o) {
    o = o || {};
    var band = F.scoreBand(g);
    return '<span class="ob-sc ob-sc--' + band + (o.lg ? ' ob-sc--lg' : '') + '" title="Grey Score ' + F.score(g) + ' · ' + F.scoreLabel(g) + '"><b>' + F.score(g) + '</b>' + (o.bare ? '' : '<i>' + F.scoreLabel(g) + '</i>') + '</span>';
  };
  OB.meter = function (g) {   // ten hairline segments
    var s = ''; for (var i = 1; i <= 10; i++) s += '<i class="' + (g >= i ? 'on' : g > i - 1 ? 'half' : '') + '"></i>';
    return '<span class="ob-meter" aria-hidden="true">' + s + '</span>';
  };
  OB.mono = function (v) { return '<span class="ob-mono" aria-hidden="true">' + esc((v.name || '?').charAt(0)) + '</span>'; };
  OB.chg = function (p, o) {
    o = o || {}; var up = p > 0, z = p === 0;
    return '<span class="ob-chg ' + (z ? '' : up ? 'is-up' : 'is-dn') + '">' + (z ? '·' : up ? '▲' : '▼') + ' ' + Math.abs(p).toFixed(1) + '%' + (o.label ? ' <em>' + o.label + '</em>' : '') + '</span>';
  };
  OB.vendorShort = function (v) { return { short: v.name.split(' ')[0], name: v.name }; };
  /* Grey Score ranking used everywhere in B: score first, then the exchange's own rank as the tiebreak, so the
     numbers printed on cards (Nº 01, 02, ...) always run in order. by: 'score' (default) or any rankedVendors key. */
  OB.ranked = function (by) {
    if (by && by !== 'score') return G.rankedVendors(by);
    return G.vendors().slice().sort(function (a, b) { return b.grey_score - a.grey_score || (a.rank || 99) - (b.rank || 99) || a.name.localeCompare(b.name); });
  };
  var rankMap = null;
  OB.rankOf = function (v) {
    if (!rankMap) { rankMap = {}; OB.ranked().forEach(function (x, i) { rankMap[x.slug] = i + 1; }); }
    return rankMap[v.slug] || v.rank;
  };
  OB.FLOOR = G.SCORE_FLOOR || 5;
  OB.COA_DEMO = 'Demo reports from the staging dataset; real COAs load from the vendor API.';   // C6
  /* C1: Luca avoids [data-luca-avoid] rects; tell the shells whenever one opens, closes or moves */
  var layoutRaf = 0;
  OB.layout = function () {
    if (layoutRaf) return;
    layoutRaf = requestAnimationFrame(function () { layoutRaf = 0; try { window.dispatchEvent(new CustomEvent('grey:layout')); } catch (e) { /* old browsers */ } });
  };
  OB.dims = function (v) {
    var shortL = { testing: 'Testing', freshness: 'Freshness', labs: 'Labs', pricing: 'Pricing', fulfilment: 'Fulfilment', response: 'Response' };
    return v.score_dims.map(function (d) { return { key: d.key, label: d.label, short: shortL[d.key] || d.label, value: d.value, weight: d.weight }; });
  };
  OB.payList = function (v) { return String(v.payments || '').split('·').map(function (s) { return s.trim(); }).filter(Boolean); };
  OB.country = function (name) { return G.data.heat.filter(function (h) { return h.country === name; })[0] || null; };
  OB.orders = {   // option B's own order book for direct (cart) checkouts; bid orders live on Grey.bids
    all: function () { return G.store.get('b.orders', []); },
    save: function (list) { G.store.set('b.orders', list); },
    get: function (id) {
      var o = OB.orders.all().filter(function (x) { return x.id === id; })[0]; if (o) return o;
      var req = G.bids.all().filter(function (r) { return r.order && (r.order.id === id || r.order.tracking === id); })[0];
      if (!req) return null;
      var bid = req.bids.filter(function (b) { return b.id === req.acceptedBid; })[0];
      if (!bid) return null;   // a request without an accepted offer (expired, cancelled, closedReason 'window') has no order
      return { id: req.order.id, tracking: req.order.tracking, vendor: bid.vendor, vendorName: bid.vendorName, total: bid.total, lines: bid.lines, createdAt: req.acceptedAt || req.createdAt, source: 'bid', requestId: req.id,
        listTotal: bid.listTotal, saved: bid.saved || 0, savedPct: bid.savedPct || 0, offer: bid.offer || null };
    },
    list: function () {
      var mine = OB.orders.all();
      G.bids.all().forEach(function (r) { if (r.order && r.status === 'accepted') { var o = OB.orders.get(r.order.id); if (o) mine.push(o); } });
      return mine.sort(function (a, b) { return b.createdAt - a.createdAt; });
    }
  };

  /* ================= router + GreyPage ================= */
  var ROUTES = ['home', 'vendors', 'vendor', 'compounds', 'compound', 'bidding', 'bid', 'bids-won', 'vendor-desk', 'intelligence', 'coas', 'pricing', 'apply', 'cart', 'checkout', 'track', 'about'];
  var ALIAS = { market: 'compounds', board: 'compounds', catalog: 'compounds', auction: 'bidding', bids: 'bids-won', 'recent-bids': 'bids-won', 'live-bids': 'bids-won', livebids: 'bids-won', desk: 'vendor-desk', vendordesk: 'vendor-desk', compliances: 'about', compliance: 'about', '': 'home' };
  var PKEY = { vendor: 'slug', compound: 'slug', bid: 'id', track: 'order' };
  function parse(hash) {
    var h = String(hash || '').replace(/^#\/?/, ''), q = '', i = h.indexOf('?');
    if (i >= 0) { q = h.slice(i + 1); h = h.slice(0, i); }
    var parts = h.split('/').filter(Boolean).map(function (s) { try { return decodeURIComponent(s); } catch (e) { return s; } });
    var route = parts[0] || 'home'; if (ALIAS[route] != null) route = ALIAS[route];
    var params = {};
    if (PKEY[route] && parts[1]) params[PKEY[route]] = parts[1];
    if (q) q.split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); try { params[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); } catch (e) { /* skip */ } });
    return { route: route, params: params, known: ROUTES.indexOf(route) >= 0 };
  }
  function href(route, params) {
    params = params || {}; route = ALIAS[route] != null ? ALIAS[route] : route;
    var key = PKEY[route], p = '#/' + (route === 'home' ? '' : route);
    if (key && params[key] != null && params[key] !== '') p += '/' + encodeURIComponent(params[key]);
    var qs = Object.keys(params).filter(function (k) { var v = params[k]; return k !== key && v != null && v !== '' && v !== false; })
      .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k] === true ? '1' : params[k]); }).join('&');
    return qs ? p + '?' + qs : p;
  }
  OB.href = href; OB.parse = parse;
  OB.setQuery = function (params) {   // update filters in the URL without re-rendering
    var GP = window.GreyPage; GP.params = params;
    try { history.replaceState(null, '', href(GP.route, params)); } catch (e) { /* file:// */ }
    G.emit('page:change', { route: GP.route, params: params });
  };

  function isVisible(e) { return !!(e && (e.offsetParent !== null || e.getClientRects().length) && !e.closest('[hidden]')); }
  var LUCA_UI = '[data-luca-ui],.l1-root,.l2-root,#l2-panel,[data-luca-agent]';   // Luca's own UI (the agent's selector)
  function keepLucaFocus() {
    var a = document.activeElement;
    if (!a || a === document.body || !a.closest || !a.closest(LUCA_UI)) return false;
    return !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  }
  OB.unfoldBook = function (book) {
    if (!book || !book.classList.contains('is-clip')) return;
    book.classList.remove('is-clip'); book.setAttribute('data-all', '1');
    var more = book.nextElementSibling; if (more && more.classList.contains('ob-book__more')) more.hidden = true;
    OB.layout();
  };

  /* A route change (GreyPage.go, a link, back/forward, Luca) closes every layer the old page had open: drawer, popover,
     command bar, phone menu and any dialog, without handing focus back to the old page. */
  function closeLayers() {
    closePop(); closeDrawer(true); closeMenu(); closeCmdk(true);
    if (OB.closeModals) OB.closeModals();
  }
  OB.closeLayers = closeLayers;

  var cur = null;
  function render() {
    var r = parse(location.hash);
    if (!r.known) { location.replace(href('home')); return; }
    var main = $('#ob-main'), prev = cur;
    if (prev) prev.cleanups.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
    closeLayers();
    var ctx = {
      route: r.route, params: r.params, cleanups: [], spots: {},
      on: function (evt, fn) { this.cleanups.push(G.on(evt, fn)); },
      spot: function (key, fn) { this.spots[key] = fn; },   // GreyPage.spotlight(key, item) handler for a figure on this view
      every: function (ms, fn) { var id = setInterval(fn, ms); this.cleanups.push(function () { clearInterval(id); }); return id; },
      after: function (ms, fn) { var id = setTimeout(fn, ms); this.cleanups.push(function () { clearTimeout(id); }); return id; },
      listen: function (el, evt, fn, opt) { el.addEventListener(evt, fn, opt); this.cleanups.push(function () { el.removeEventListener(evt, fn, opt); }); }
    };
    cur = ctx;
    var GP = window.GreyPage, same = prev && prev.route === r.route && JSON.stringify(prev.paramsKey) === JSON.stringify(PKEY[r.route] ? r.params[PKEY[r.route]] : null);
    GP.route = r.route; GP.params = r.params; ctx.paramsKey = PKEY[r.route] ? r.params[PKEY[r.route]] : null;
    var view = OB.views[r.route], out;
    try { out = view(r.params, ctx) || {}; } catch (e) { console.error(e); out = { html: '<section class="ob-wrap ob-pad"><h1 class="ob-h1" tabindex="-1">Something went wrong.</h1><p class="ob-lede">Try the <a href="#/">front page</a>.</p></section>' }; }
    if (typeof out === 'string') out = { html: out };
    main.innerHTML = out.html;
    main.classList.remove('is-enter'); void main.offsetWidth; main.classList.add('is-enter');
    document.title = (out.title ? out.title + ' · ' : '') + 'The Grey · Obsidian';
    $$('[data-nav]').forEach(function (a) { var on = a.getAttribute('data-nav') === r.route || (a.getAttribute('data-nav-also') || '').split(' ').indexOf(r.route) >= 0; a.classList.toggle('is-on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (!same) {
      window.scrollTo(0, 0);
      var h1 = $('h1', main); if (h1 && !h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
      /* The new page's heading takes focus, except while the visitor is typing to Luca on a desktop: "take me to the
         vendors" must leave the cursor in his box for the next line. The live region names the new page instead. Touch
         screens still move focus, which also folds the on-screen keyboard away from the page Luca just opened. */
      if (keepLucaFocus()) OB.say((out.title || 'Front page') + ' page');
      else if (h1) { try { h1.focus({ preventScroll: true }); } catch (e) { /* old browsers */ } }
    }
    try { if (out.mount) out.mount(main, ctx); } catch (e) { console.error(e); }
    reveal(main);
    G.emit('page:change', { route: r.route, params: r.params });
    OB.layout();
  }
  OB.render = render;

  window.GreyPage = {
    option: 'b', name: 'Obsidian', route: 'home', params: {},
    go: function (route, params) { var h = href(route, params); if (location.hash === h || (h === '#/' && !location.hash)) render(); else location.hash = h; },
    href: href,
    /* C1: 'bidlist' / 'cart' return the open drawer panel while it is open (so a highlight lands on the drawer,
       not on a covered header button). Otherwise the visible element for the key: inside an open drawer first,
       then page content, then the header; in-view before off-screen. A listing row tucked away by the phone
       "show all offers" fold is unfolded and returned; nav:<route> on phone falls back to the menu. */
    target: function (key) {
      key = String(key);
      if ((key === 'bidlist' || key === 'cart') && drawerKind === key) return $('#ob-drawer');
      if (key === 'search') { var ck = $('#ob-cmdk'); if (ck && !ck.hidden) return $('#ob-cmdk-q'); }
      var all = $$('[data-luca="' + key.replace(/"/g, '\\"') + '"]'), vis = all.filter(isVisible);
      if (!vis.length) {
        var folded = all.filter(function (e) { return e.closest('.ob-book.is-clip'); })[0];
        if (folded) { OB.unfoldBook(folded.closest('.ob-book')); return folded; }
        if (key.indexOf('nav:') === 0) { var mb = $('[data-act="menu"]'); return mb && isVisible(mb) ? mb : null; }
        return null;
      }
      var ckl = $('#ob-cmdk'), drawer = drawerKind ? $('#ob-drawer') : ckl && !ckl.hidden ? ckl : null, main = $('#ob-main');
      var rank = function (e) { return drawer && drawer.contains(e) ? 2 : main && main.contains(e) ? 1 : 0; };
      vis.sort(function (a, b) { return rank(b) - rank(a); });
      var top = vis.filter(function (e) { return rank(e) === rank(vis[0]); });
      var vh = window.innerHeight, inView = top.filter(function (e) { var r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < vh; });
      return inView[0] || top[0];
    },
    openBidList: function () { openDrawer('bidlist'); },
    openCart: function () { openDrawer('cart'); },
    /* Light one item in a figure on this page and return the element that now stands for it (Luca walks to it), or null
       when this page has no such figure or item. Keys: 'heatmap' (intelligence) and 'globe' (home): a country name or
       code, or a rank, shown with its tooltip · 'rankings': vendor slug/name or rank 1-8 · 'rising': compound slug/name or
       rank · 'supply': a category · 'scatter' (compound page): a vendor slug/name. item null/'top' = the hottest item.
       spotlight(key, false) clears one figure, spotlight() clears all; a route change clears everything. */
    spotlight: function (key, item) {
      var spots = cur ? cur.spots : {};
      if (key == null) { Object.keys(spots).forEach(function (k) { try { spots[k](false); } catch (e) { /* view gone */ } }); return null; }
      var fn = spots[String(key)]; if (!fn) return null;
      try { return fn(item == null || item === 'top' || item === 'hot' ? null : item) || null; } catch (e) { console.error(e); return null; }
    },
    filter: function (p) {
      p = p || {}; var q = {};
      ['size', 'minScore', 'region', 'worldwide', 'sort', 'inStock', 'q', 'cat'].forEach(function (k) { if (p[k] != null && p[k] !== '') q[k] = p[k]; });
      if (p.category) q.cat = p.category;
      if (p.compound) {
        var c = G.compound(typeof p.compound === 'object' ? p.compound.slug : p.compound);
        if (c) { q.slug = c.slug; this.go('compound', q); return; }
      }
      if (q.cat && !q.region && q.minScore == null) { this.go('compounds', { cat: q.cat, sort: q.sort }); return; }
      delete q.size; delete q.inStock; delete q.cat;
      this.go('vendors', q);
    }
  };

  /* ================= shell: header, tape, footer ================= */
  var ICON = {
    search: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.6"/><path d="M12.8 12.8 17 17"/></svg>',
    gavel: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 16.5h8"/><path d="m7.2 6.4 4.4-4.4 4.4 4.4-4.4 4.4z"/><path d="m9.4 8.6-5.6 5.6"/></svg>',
    bag: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 6.5h12l-1 10.5H5z"/><path d="M7.3 6.5V5a2.7 2.7 0 0 1 5.4 0v1.5"/></svg>',
    close: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg>',
    menu: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7h14M3 13h14"/></svg>',
    arrow: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 6l4 4-4 4"/></svg>',
    spark: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5 11.6 8.4 17.5 10l-5.9 1.6L10 17.5l-1.6-5.9L2.5 10l5.9-1.6z"/></svg>',
    check: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4.5 10.5 3.5 3.5 7.5-8"/></svg>',
    plus: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg>',
    trash: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 6h11M8 6V4h4v2M6 6l.7 10h6.6L14 6"/></svg>',
    globe: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c2.2 2.4 2.2 11.6 0 14M10 3c-2.2 2.4-2.2 11.6 0 14"/></svg>',
    doc: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2.5h7l3 3v12H5z"/><path d="M12 2.5v3h3M7.5 10h5M7.5 13h5"/></svg>'
  };
  OB.icon = ICON;
  var NAV = [['compounds', 'Market', 'compound'], ['vendors', 'Vendors', 'vendor'], ['bidding', 'Auction', 'bid'], ['bids-won', 'Live bids', ''], ['intelligence', 'Intelligence', ''], ['coas', 'COAs', ''], ['pricing', 'Pricing', 'apply'], ['about', 'About', '']];
  var NOTICE = 'Concept preview for The Grey · demo data · no orders taken';
  OB.NOTICE = NOTICE;
  OB.FOOT = 'For laboratory research use only. Not for human or veterinary use, and not for diagnostic or therapeutic use. Products listed have not been approved by the FDA. Each COA covers one lot.';
  function tapeHTML() {
    var items = G.compounds().map(function (c) { var s = OB.cstats(c); return '<a class="tp-i" href="' + href('compound', { slug: c.slug }) + '" tabindex="-1"><b>' + esc(s.sym) + '</b> <span>' + F.usd(c.min_price_mg) + '</span> ' + OB.chg(s.chg) + '</a>'; }).join('');
    return '<div class="ob-tape__track" aria-hidden="true"><div class="ob-tape__run">' + items + '</div><div class="ob-tape__run">' + items + '</div></div>';
  }
  /* "Live bids" carries a small live dot: the page is a moving feed of won bids */
  function navLabel(n) { return n[0] === 'bids-won' ? '<i class="ob-navlive" aria-hidden="true"></i>' + n[1] : n[1]; }
  function shell() {
    var nav = NAV.map(function (n) { return '<a href="' + href(n[0]) + '" data-nav="' + n[0] + '" data-nav-also="' + n[2] + '" data-luca="nav:' + n[0] + '">' + navLabel(n) + '</a>'; }).join('');
    var mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    var hdr = document.createElement('header'); hdr.className = 'ob-hdr'; hdr.id = 'ob-hdr';
    hdr.innerHTML =
      '<div class="ob-strip"><p class="ob-notice"><i class="ob-dot" aria-hidden="true"></i>' + NOTICE + '</p><div class="ob-tape">' + tapeHTML() + '</div></div>' +
      '<div class="ob-bar ob-wrap">' +
        '<a class="ob-mark" href="#/" data-luca="nav:home" aria-label="The Grey, exchange home"><span class="ob-mark__w">The Grey</span><span class="ob-mark__x">Exchange</span></a>' +
        '<nav class="ob-nav" aria-label="Main">' + nav + '</nav>' +
        '<div class="ob-acts">' +
          '<button type="button" class="ob-cmdbtn" data-act="cmdk" data-luca="search" aria-label="Search the exchange (' + (mac ? 'Command' : 'Control') + ' K)">' + ICON.search + '<span>Search the exchange</span><kbd>' + (mac ? '⌘' : 'Ctrl') + ' K</kbd></button>' +
          '<button type="button" class="ob-hb" data-act="open-bidlist" data-luca="bidlist" aria-label="Bid List">' + ICON.gavel + '<span class="ob-hb__l">Bid List</span><span class="ob-count" data-count="bidlist">0</span></button>' +
          '<button type="button" class="ob-hb" data-act="open-cart" data-luca="cart" aria-label="Cart">' + ICON.bag + '<span class="ob-hb__l">Cart</span><span class="ob-count" data-count="cart">0</span></button>' +
          '<button type="button" class="ob-hb ob-hb--menu" data-act="menu" aria-label="Menu" aria-expanded="false" aria-controls="ob-menu">' + ICON.menu + '</button>' +
        '</div>' +
      '</div>';
    document.body.insertBefore(hdr, document.body.firstChild);
    /* The phone menu lives on <body>, not inside the header: the header's backdrop-filter makes it the containing
       block for fixed children, which clipped the menu to a 164px box (B-01). */
    var menu = document.createElement('div'); menu.className = 'ob-menu'; menu.id = 'ob-menu'; menu.hidden = true; menu.setAttribute('data-luca-avoid', '');
    var extra = [['vendor-desk', 'Vendor desk'], ['apply', 'Apply as vendor'], ['track', 'Track an order']];
    menu.innerHTML = '<nav aria-label="Mobile">' + NAV.concat(extra.map(function (x) { return [x[0], x[1], '']; })).map(function (n, i) { return '<a href="' + href(n[0]) + '" data-nav="' + n[0] + '" data-nav-also="' + n[2] + '" data-luca="nav:' + n[0] + '" data-n="' + String(i + 1).padStart(2, '0') + '" style="--i:' + i + '">' + navLabel(n) + '</a>'; }).join('') + '</nav>' +
      '<p class="ob-menu__ft">For laboratory research use only. Not for human or veterinary use.</p>';
    var main = document.createElement('main'); main.id = 'ob-main'; main.className = 'ob-main'; main.tabIndex = -1;
    hdr.parentNode.insertBefore(main, hdr.nextSibling);
    hdr.parentNode.insertBefore(menu, main);
    /* the footer is the same on every route and sits after <main>, not inside it, so "the page" means the page */
    var fw = document.createElement('div'); fw.innerHTML = footerHTML();
    main.parentNode.insertBefore(fw.firstChild, main.nextSibling);
    var skip = document.createElement('a'); skip.className = 'ob-skip'; skip.href = '#ob-main'; skip.textContent = 'Skip to content';
    skip.addEventListener('click', function (e) { e.preventDefault(); main.focus(); });
    document.body.insertBefore(skip, hdr);
    var dock = document.createElement('div'); dock.innerHTML =
      '<div class="ob-scrim" data-act="close-drawer" hidden></div>' +
      '<aside class="ob-drawer" id="ob-drawer" role="dialog" aria-modal="true" aria-labelledby="ob-drawer-t" data-luca-avoid hidden><div class="ob-drawer__in"></div></aside>' +
      '<div class="ob-cmdk" id="ob-cmdk" hidden><div class="ob-cmdk__scrim" data-act="cmdk-close"></div>' +
        '<div class="ob-cmdk__panel" role="dialog" aria-modal="true" aria-label="Search the exchange" data-luca-avoid>' +
          '<div class="ob-cmdk__bar">' + ICON.search + '<input id="ob-cmdk-q" type="text" data-luca="search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="ob-cmdk-list" aria-autocomplete="list" placeholder="Search compounds, vendors, actions…"><button type="button" class="ob-cmdk__esc" data-act="cmdk-close">esc</button></div>' +
          '<div class="ob-cmdk__list" id="ob-cmdk-list" role="listbox" aria-label="Results"></div>' +
          '<div class="ob-cmdk__foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span><span class="ob-cmdk__ru">Research use only</span></div>' +
        '</div></div>' +
      '<div class="ob-toasts" aria-live="polite" aria-atomic="false"></div>' +
      '<div class="ob-pop" id="ob-pop" role="dialog" aria-modal="false" data-luca-avoid hidden></div>' +
      '<div class="ob-sr" id="ob-live" aria-live="polite"></div>';
    while (dock.firstChild) document.body.appendChild(dock.firstChild);
    updateCounts(true);
  }
  function footerHTML() {
    var col = function (t, links) { return '<div class="ob-fcol"><h2>' + t + '</h2>' + links.map(function (l) { return '<a href="' + href(l[0], l[2]) + '"' + (l[0] === 'vendor-desk' ? ' data-luca="nav:vendor-desk"' : '') + '>' + l[1] + '</a>'; }).join('') + '</div>'; };
    return '<footer class="ob-foot"><div class="ob-wrap">' +
      '<div class="ob-foot__top"><p class="ob-foot__line">Trust isn\u2019t given.<br><em>It\u2019s verified.</em></p>' +
      '<div class="ob-foot__cols">' +
        col('Exchange', [['compounds', 'Market board'], ['vendors', 'Vendor dossiers'], ['coas', 'COA library'], ['intelligence', 'Intelligence']]) +
        col('Auction', [['bidding', 'How bidding works'], ['bids-won', 'Live bids'], ['vendor-desk', 'Vendor desk'], ['track', 'Track an order'], ['cart', 'Cart']]) +
        col('Vendors', [['pricing', 'Membership'], ['apply', 'Apply to list'], ['about', 'Standards']]) +
      '</div></div>' +
      '<div class="ob-foot__legal"><p class="ob-ru">' + OB.FOOT.replace(/^(For laboratory research use only\.)/, '<b>$1</b>') + '</p>' +
      '<p class="ob-foot__meta"><span>' + NOTICE + '</span><span>Demo vendors are not real. Score breakdowns, ratings, response times and heat-map values are illustrative.</span><span>© 2026 The Grey</span></p></div>' +
      '</div></footer>';
  }
  function updateCounts(silent) {
    var b = G.bidList.count(), c = G.cart.count();
    $$('[data-count="bidlist"]').forEach(function (e) { var was = e.textContent; e.textContent = b; e.classList.toggle('is-zero', !b); if (!silent && String(b) !== was) bump(e); });
    $$('[data-count="cart"]').forEach(function (e) { var was = e.textContent; e.textContent = c; e.classList.toggle('is-zero', !c); if (!silent && String(c) !== was) bump(e); });
    var bl = $('[data-luca="bidlist"].ob-hb'); if (bl) bl.setAttribute('aria-label', 'Bid List, ' + F.plural(b, 'item'));
    var ct = $('[data-luca="cart"].ob-hb'); if (ct) ct.setAttribute('aria-label', 'Cart, ' + F.plural(c, 'vial'));
  }
  function bump(e) { var b = e.closest('.ob-hb') || e; b.classList.remove('is-bump'); void b.offsetWidth; b.classList.add('is-bump'); }

  /* ================= toasts ================= */
  OB.toast = function (msg, o) {
    o = o || {};
    var box = $('.ob-toasts'); if (!box) return;
    var el = document.createElement('div'); el.className = 'ob-toast' + (o.kind ? ' ob-toast--' + o.kind : '');
    el.innerHTML = '<span class="ob-toast__i">' + (o.kind === 'warn' ? '!' : ICON.check) + '</span><span class="ob-toast__m">' + esc(msg) + '</span>' + (o.action ? '<button type="button" class="ob-toast__a">' + esc(o.action.label) + '</button>' : '');
    if (o.action) el.querySelector('button').addEventListener('click', function () { o.action.fn(); kill(); });
    el.setAttribute('data-luca-avoid', '');
    box.appendChild(el); requestAnimationFrame(function () { el.classList.add('is-in'); });
    var t = setTimeout(kill, o.ms || 3600);
    function kill() { clearTimeout(t); el.classList.remove('is-in'); setTimeout(function () { el.remove(); OB.layout(); }, 400); }
    while (box.children.length > 3) box.firstChild.remove();
    OB.layout();
  };
  OB.say = function (msg) { var l = $('#ob-live'); if (l) { l.textContent = ''; setTimeout(function () { l.textContent = msg; }, 30); } };

  /* ================= Bid List / cart actions ================= */
  OB.addBid = function (compound, size, qty, o) {
    var r = G.bidList.add({ compound: compound, size: size, qty: qty });
    if (!r.ok) { OB.toast(r.error, { kind: 'warn' }); return r; }
    if (!(o && o.quiet)) OB.toast('Bid List · ' + qty + ' × ' + r.item.compound + ' ' + r.item.size, { action: { label: 'View', fn: function () { openDrawer('bidlist'); } } });
    return r;
  };
  OB.addCart = function (listingId, qty) {
    var l = G.listing(listingId), r = G.cart.add(listingId, qty);
    if (!r.ok) { OB.toast(r.error, { kind: 'warn' }); return r; }
    var line = G.cart.items().filter(function (i) { return i.listing.id === listingId; })[0];
    OB.toast('Cart · ' + (line ? line.qty : qty) + ' × ' + l.compound + ' ' + l.size + ' from ' + l.vendor + (l.moq_n > 1 && qty < l.moq_n ? ' (MOQ ' + l.moq_n + ')' : ''), { action: { label: 'View', fn: function () { openDrawer('cart'); } } });
    return r;
  };
  /* What "send" does for a match: every vendor at Grey Score 5.0+ that stocks the whole list (the client's rule: it
     goes to everyone who has it); vendors under the floor are skipped unless the buyer ticks them on the auction-room
     page. -> {n, label, note, above, skipped} */
  OB.sendPlan = function (m) {
    var above = m.vendors.filter(function (x) { return !x.belowFloor; }).length, skipped = m.vendors.length - above, fl = F.score(OB.FLOOR);
    var skip = skipped ? ' Skipped ' + F.plural(skipped, 'vendor') + ' under Grey Score ' + fl + '.' : '';
    if (!above) { var k = Math.min(5, m.vendors.length); return { n: k, above: 0, skipped: skipped, label: 'Send to ' + F.plural(k, 'vendor'), note: 'Every vendor that stocks this list scores under Grey Score ' + fl + '. Read their dossiers before you accept an offer.' }; }
    return { n: above, above: above, skipped: skipped,
      label: above === 1 ? 'Send to the 1 vendor at ' + fl + '+' : 'Send to all ' + above + ' at ' + fl + '+',
      note: 'Every vendor at Grey Score ' + fl + '+ that stocks the whole list. 24 hours to answer.' + skip };
  };
  OB.sendBid = function (o) {
    o = o || {};
    /* count the skipped vendors BEFORE create(): create() clears the Bid List, so a match afterwards sees nothing */
    var skipped = 0;
    if (!(o.vendors && o.vendors.length)) { try { var mt = G.bidList.match(o.items || null); skipped = mt.vendors.length > mt.belowFloor ? mt.belowFloor : 0; } catch (e) { skipped = 0; } }
    var r = G.bids.create(o.items || null, { max: o.max || null, vendors: o.vendors || null });
    if (!r.ok) { OB.toast(r.error, { kind: 'warn' }); return r; }
    closeDrawer(); OB.toast('Request ' + r.request.id + ' sent to ' + F.plural(r.request.matched.length, 'vendor') + '. They have 24 hours' + (skipped ? '. Skipped ' + skipped + ' under Grey Score ' + F.score(OB.FLOOR) + '.' : '.'));
    window.GreyPage.go('bid', { id: r.request.id });
    return r;
  };
  /* the checkout choice, also on the cart drawer: send the whole cart out to bid (Grey.bids.fromCart). On failure the
     cart stays as it is and the blocking lines are named. -> the fromCart result */
  OB.sendFromCart = function (o) {
    o = o || {};
    var r = G.bids.fromCart();
    if (!r.ok) {
      var why = (r.blocking || []).map(function (b) { return b.item.compound + ' ' + b.item.size + ' (' + F.plural(b.carriedBy, 'vendor') + ')'; }).join(', ');
      if (!o.quiet) OB.toast(r.blocking && r.blocking.length ? 'No single vendor stocks all of it: ' + why + '. Your cart is unchanged.' : r.error, { kind: 'warn', ms: 6000 });
      return r;
    }
    closeDrawer(true);
    OB.toast('Request ' + r.request.id + ' sent to ' + F.plural(r.request.matched.length, 'vendor') + '. They have 24 hours.');
    window.GreyPage.go('bid', { id: r.request.id });
    return r;
  };
  /* one status vocabulary for requests everywhere in B */
  OB.reqStatus = function (r) {
    if (r.status === 'open') return { label: 'Live', cls: 'is-live' };
    if (r.status === 'accepted') return { label: 'Won', cls: 'is-ok' };
    if (r.status === 'expired') return { label: r.resubmittedAs ? 'Sent again' : r.fallback ? 'Bought at list' : 'No winner', cls: 'is-pend' };
    if (r.status === 'cancelled') return { label: 'Cancelled', cls: '' };
    return { label: String(r.status || ''), cls: '' };
  };
  OB.qtyOf = function (scope) { var i = scope && scope.querySelector('input[type=number]'); return i ? Math.max(1, Math.min(9999, parseInt(i.value, 10) || 1)) : 1; };
  OB.qtyHTML = function (v, label, min) {
    return '<span class="ob-qty"><button type="button" data-act="qty" data-d="-1" aria-label="Fewer vials">−</button><input type="number" inputmode="numeric" min="' + (min || 1) + '" max="9999" value="' + (v || 1) + '" aria-label="' + esc(label || 'Quantity in vials') + '"><button type="button" data-act="qty" data-d="1" aria-label="More vials">+</button></span>';
  };

  /* ================= drawers ================= */
  var drawerKind = null, drawerOpener = null;
  function openDrawer(kind) {
    var d = $('#ob-drawer'), s = $('.ob-scrim'); if (!d) return;
    closePop(); closeCmdk(true); closeMenu();
    if (!drawerKind) drawerOpener = document.activeElement;
    drawerKind = kind; renderDrawer();
    d.hidden = false; s.hidden = false;
    requestAnimationFrame(function () { d.classList.add('is-open'); s.classList.add('is-open'); });
    document.documentElement.classList.add('ob-lock', 'ob-drawer-open');
    setTimeout(function () { var f = d.querySelector('.ob-drawer__x'); if (f) f.focus(); }, 60);
    OB.layout(); setTimeout(OB.layout, 480);   // once now (so Luca starts moving), once when the slide-in settles
  }
  function closeDrawer(instant) {
    var d = $('#ob-drawer'), s = $('.ob-scrim'); if (!d || !drawerKind) return;
    drawerKind = null; d.classList.remove('is-open'); s.classList.remove('is-open');
    document.documentElement.classList.remove('ob-lock', 'ob-drawer-open');
    var done = function () { if (!drawerKind) { d.hidden = true; s.hidden = true; OB.layout(); } };
    if (instant === true || OB.reduced()) done(); else setTimeout(done, 380);
    if (drawerOpener && instant !== true && document.contains(drawerOpener)) { try { drawerOpener.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    drawerOpener = null;
  }
  OB.openDrawer = openDrawer; OB.closeDrawer = closeDrawer;
  function renderDrawer() {
    var box = $('#ob-drawer .ob-drawer__in'); if (!box || !drawerKind) return;
    var keep = document.activeElement && box.contains(document.activeElement) ? (document.activeElement.getAttribute('data-k') || null) : null;
    box.innerHTML = drawerKind === 'bidlist' ? bidListHTML() : cartHTML();
    if (keep) { var k = box.querySelector('[data-k="' + keep + '"]'); if (k) k.focus(); }
  }
  OB.renderDrawer = renderDrawer;
  function bidListHTML() {
    var items = G.bidList.items(), m = items.length ? G.bidList.match() : null, vials = G.bidList.vials();
    var h = '<div class="ob-drawer__hd"><div><p class="ob-eyebrow">Your Bid List</p><h2 id="ob-drawer-t" class="ob-drawer__t">' + (items.length ? F.plural(items.length, 'line') + ' · ' + F.plural(vials, 'vial') : 'Empty, for now') + '</h2></div>' +
      '<button type="button" class="ob-drawer__x" data-act="close-drawer" aria-label="Close Bid List">' + ICON.close + '</button></div>';
    h += '<div class="ob-drawer__bd">';
    if (!items.length) {
      h += '<div class="ob-empty"><div class="ob-empty__art" aria-hidden="true">' + ICON.gavel + '</div><p class="ob-empty__t">Post once. Let verified vendors compete.</p>' +
        '<p>Add compounds from the board, pick a vial size and quantity, then send the list to every vendor that stocks all of it.</p>' +
        '<a class="ob-btn ob-btn--line" href="' + href('compounds') + '">Open the market board</a></div>';
    } else {
      h += '<ul class="ob-dl" aria-label="Bid List items">' + items.map(function (it, i) {
        var c = G.compound(it.compound);
        return '<li class="ob-dl__i" data-bl-c="' + esc(it.compound) + '" data-bl-s="' + esc(it.size) + '"><div class="ob-dl__n"><span class="ob-sym">' + esc(OB.sym(c)) + '</span><div><a href="' + href('compound', { slug: c.slug }) + '">' + esc(it.compound) + '</a><small>' + esc(it.size) + ' vials</small></div></div>' +
          '<div class="ob-dl__q">' + OB.qtyHTML(it.qty, 'Vials of ' + it.compound + ' ' + it.size).replace('<input ', '<input data-k="blq' + i + '" data-act-change="bl-qty" ') +
          '<button type="button" class="ob-ib" data-act="bl-remove" data-luca-noclick aria-label="Remove ' + esc(it.compound + ' ' + it.size) + '">' + ICON.trash + '</button></div></li>';
      }).join('') + '</ul>';
      if (m.vendors.length) {
        var s = OB.sendPlan(m), top = m.vendors.slice(0, 3);
        h += '<div class="ob-match"><p class="ob-match__k"><b>' + m.vendors.length + '</b> ' + (m.vendors.length === 1 ? 'vendor stocks' : 'vendors stock') + ' everything on your list</p>' +
          '<ol>' + top.map(function (x) { return '<li data-luca="vendor:' + esc(x.vendor.slug) + '"><a href="' + href('vendor', { slug: x.vendor.slug }) + '">' + esc(x.vendor.name) + '</a>' + OB.scoreChip(x.vendor.grey_score, { bare: !x.belowFloor }) + '<span class="ob-num">' + F.usd(x.total) + '</span></li>'; }).join('') + '</ol>' +
          '<p class="ob-fine">Ranked by value: 65% price, 35% Grey Score. Totals at listed prices. Each vendor answers with their own offer, at or under these, within 24 hours. You never name a price.</p></div>';
        h += '</div><div class="ob-drawer__ft"><button type="button" class="ob-btn ob-btn--gold ob-btn--block" data-act="bl-send" data-max="' + s.n + '">' + esc(s.label) + ' ' + ICON.arrow + '</button>' +
          '<div class="ob-drawer__row"><a href="' + href('bidding') + '" class="ob-link">Pick vendors yourself</a><button type="button" class="ob-link" data-act="bl-clear" data-luca-noclick>Clear list</button></div>' +
          '<p class="ob-fine ob-drawer__note">' + esc(s.note) + '</p></div>';
        return h;
      }
      h += '<div class="ob-match ob-match--none"><p class="ob-match__k">No single vendor stocks every line yet.</p><ul>' + m.blocking.map(function (b) { return '<li>' + esc(b.item.compound + ' ' + b.item.size) + '<span>' + F.plural(b.carriedBy, 'vendor') + ' in stock</span></li>'; }).join('') + '</ul>' +
        '<p class="ob-fine">Remove or swap a line and the match updates instantly.</p></div>';
      h += '</div><div class="ob-drawer__ft"><button type="button" class="ob-btn ob-btn--gold ob-btn--block" disabled>Send to bid</button><div class="ob-drawer__row"><a href="' + href('bidding') + '" class="ob-link">Open the auction room</a><button type="button" class="ob-link" data-act="bl-clear" data-luca-noclick>Clear list</button></div>' +
        '<p class="ob-fine ob-drawer__note">Bid Lists go only to vendors who stock every line.</p></div>';
      return h;
    }
    return h + '</div>';
  }
  function cartHTML() {
    var groups = G.cart.byVendor(), total = G.cart.total();
    var h = '<div class="ob-drawer__hd"><div><p class="ob-eyebrow">Cart · direct buy</p><h2 id="ob-drawer-t" class="ob-drawer__t">' + (groups.length ? F.plural(G.cart.count(), 'vial') + ' · ' + F.plural(groups.length, 'vendor') : 'Nothing here yet') + '</h2></div>' +
      '<button type="button" class="ob-drawer__x" data-act="close-drawer" aria-label="Close cart">' + ICON.close + '</button></div><div class="ob-drawer__bd">';
    if (!groups.length) {
      h += '<div class="ob-empty"><div class="ob-empty__art" aria-hidden="true">' + ICON.bag + '</div><p class="ob-empty__t">Buy at the listed price, from any vendor.</p><p>Add offers from an instrument page or a vendor dossier. Orders are grouped by vendor at checkout.</p>' +
        '<a class="ob-btn ob-btn--line" href="' + href('compounds') + '">Browse the board</a></div></div>';
      return h;
    }
    h += groups.map(function (g) {
      return '<section class="ob-cg"><header><a href="' + href('vendor', { slug: g.vendor.slug }) + '">' + esc(g.vendor.name) + '</a>' + OB.scoreChip(g.vendor.grey_score, { bare: true }) + '<span class="ob-num">' + F.usd(g.subtotal) + '</span></header>' +
        g.items.map(function (it) {
          var l = it.listing;
          return '<div class="ob-cl" data-listing="' + esc(l.id) + '"><div><b>' + esc(l.compound) + '</b> <small>' + esc(l.size) + ' · ' + F.usd(l.price_vial) + '/vial</small></div><div class="ob-cl__r">' +
            OB.qtyHTML(it.qty, 'Vials of ' + l.compound + ' ' + l.size).replace('<input ', '<input data-k="cq-' + esc(l.id) + '" data-act-change="cart-qty" ') +
            '<button type="button" class="ob-ib" data-act="cart-remove" data-luca-noclick aria-label="Remove ' + esc(l.compound + ' ' + l.size) + '">' + ICON.trash + '</button></div></div>';
        }).join('') + '</section>';
    }).join('');
    h += '</div><div class="ob-drawer__ft"><p class="ob-tot"><span>Subtotal</span><b class="ob-num">' + F.usd(total) + '</b></p>' +
      '<a class="ob-btn ob-btn--gold ob-btn--block" href="' + href('checkout') + '" data-act="close-drawer-nav" data-luca="checkout">Research-use checkout ' + ICON.arrow + '</a>' +
      '<button type="button" class="ob-btn ob-btn--line ob-btn--block ob-btn--bid" data-act="cart-send-bid" data-luca="cart.bid">' + ICON.gavel + ' Send to bid <small>24 h to beat these prices</small></button>' +
      '<div class="ob-drawer__row"><button type="button" class="ob-link" data-act="cart-to-bid">Move to my Bid List</button><a class="ob-link" href="' + href('cart') + '" data-act="close-drawer-nav">Full cart</a></div>' +
      '<p class="ob-fine ob-drawer__note">Send to bid: every vendor who stocks all of it gets 24 hours to beat these prices. You never name a price. This preview takes no payment.</p></div>';
    return h;
  }

  /* ================= popover (Add to Bid List picker) ================= */
  var popFor = null;
  function openPop(anchor, html, onMount) {
    var p = $('#ob-pop'); closeCmdk(true);
    popFor = anchor; p.innerHTML = html; p.hidden = false;
    var r = anchor.getBoundingClientRect(), pw = p.offsetWidth, ph = p.offsetHeight, vw = document.documentElement.clientWidth;
    var x = Math.max(12, Math.min(vw - pw - 12, r.right - pw)), y = r.bottom + 8;
    if (y + ph > window.innerHeight - 120 && r.top - ph - 8 > 70) y = r.top - ph - 8;
    p.style.left = x + 'px'; p.style.top = (y + window.scrollY) + 'px';
    requestAnimationFrame(function () { p.classList.add('is-open'); });
    anchor.setAttribute('aria-expanded', 'true');
    if (onMount) onMount(p);
    OB.layout();
    var f = p.querySelector('[data-autofocus]') || p.querySelector('button, input'); if (f) f.focus();
  }
  function closePop(restore) {
    var p = $('#ob-pop'); if (!p || p.hidden) return;
    p.classList.remove('is-open'); p.hidden = true; OB.layout();
    if (popFor) { popFor.setAttribute('aria-expanded', 'false'); if (restore) try { popFor.focus(); } catch (e) { /* ignore */ } }
    popFor = null;
  }
  OB.openPop = openPop; OB.closePop = closePop;
  OB.bidPicker = function (anchor, slug) {
    var c = G.compound(slug); if (!c) return;
    var st = OB.cstats(c), size = c.sizes[c.sizes.length - 1];
    var html = '<form class="ob-pick" data-pick="' + esc(c.slug) + '"><p class="ob-eyebrow">Add to Bid List</p><p class="ob-pick__t"><span class="ob-sym">' + esc(st.sym) + '</span>' + esc(c.name) + '</p>' +
      '<fieldset class="ob-seg"><legend class="ob-sr">Vial size</legend>' + c.sizes.map(function (s) { return '<label><input type="radio" name="size" value="' + esc(s) + '"' + (s === size ? ' checked' : '') + '><span>' + esc(s) + '</span></label>'; }).join('') + '</fieldset>' +
      '<div class="ob-pick__q"><span>Vials</span>' + OB.qtyHTML(10, 'Vials of ' + c.name) + '</div>' +
      '<button type="submit" class="ob-btn ob-btn--gold ob-btn--block" data-autofocus>' + ICON.gavel + ' Add to Bid List</button>' +
      '<p class="ob-fine">Best ask ' + F.mg(c.min_price_mg) + ' · ' + st.inStock + ' offers in stock</p></form>';
    openPop(anchor, html, function (p) {
      p.querySelector('form').addEventListener('submit', function (e) {
        e.preventDefault(); var f = e.target, sz = (f.querySelector('input[name=size]:checked') || {}).value;
        OB.addBid(c.name, sz, OB.qtyOf(f)); closePop(true);
      });
    });
  };

  /* ================= command bar ================= */
  var cmd = { items: [], sel: 0, opener: null };
  function pagesList() {
    return [['compounds', 'Market board', 'Every compound as an instrument'], ['vendors', 'Vendor dossiers', '44 vetted vendors'], ['bidding', 'Auction room', 'Build and send a Bid List'],
      ['bids-won', 'Live bids', 'Won by which vendor, items, total, savings'], ['vendor-desk', 'Vendor desk', 'What vendors see (demo)'], ['intelligence', 'Intelligence', 'Signals, rankings, heat map'], ['coas', 'COA library', '213 lab reports'], ['pricing', 'Vendor membership', '$2,000/month + 15% on closed bids'],
      ['apply', 'Apply as a vendor', 'Four short steps'], ['cart', 'Cart', 'Direct buy'], ['checkout', 'Checkout', 'Research-use checkout'], ['track', 'Track an order', 'Order timeline'], ['about', 'About The Grey', 'Standards and research-use policy'], ['home', 'Front page', 'The exchange']];
  }
  function cmdResults(q) {
    var out = [], ql = q.trim().toLowerCase();
    var brand = ql && Object.keys(G.brands || {}).filter(function (b) { return ql.indexOf(b) >= 0; })[0];
    if (brand) out.push({ g: 'Note', label: 'The Grey lists research compounds only', sub: 'Branded medicines are not sold here and have no "alternatives" on the exchange.', icon: 'doc', h: href('about'), run: function () { window.GreyPage.go('about'); } });
    var act = [
      { label: 'Open your Bid List', sub: F.plural(G.bidList.count(), 'line'), icon: 'gavel', run: function () { openDrawer('bidlist'); } },
      { label: 'Open your cart', sub: F.plural(G.cart.count(), 'vial'), icon: 'bag', run: function () { openDrawer('cart'); } }
    ];
    if (G.bidList.count()) act.unshift({ label: 'Send my Bid List out to bid', sub: 'Every vendor at Grey Score ' + F.score(OB.FLOOR) + '+ that stocks it · 24 hours to answer', icon: 'arrow', run: function () { OB.sendBid({}); } });
    if (G.cart.count()) act.push({ label: 'Send my cart out to bid', sub: 'Vendors get 24 hours to beat the listed prices', icon: 'gavel', run: function () { OB.sendFromCart(); } });
    var latest = G.bids.latest(); if (latest) act.push({ label: 'Watch request ' + latest.id, sub: latest.status === 'open' ? 'Live auction room · ' + F.left(G.bids.timeLeft(latest)) + ' left' : 'Status: ' + OB.reqStatus(latest).label, icon: 'gavel', h: href('bid', { id: latest.id }), run: function () { window.GreyPage.go('bid', { id: latest.id }); } });
    if (!ql) {
      (G.data.trending_searches || []).forEach(function (n) { var c = G.compound(n); if (c) out.push(compItem(c, 'Trending')); });
      act.forEach(function (a) { a.g = 'Actions'; out.push(a); });
      pagesList().slice(0, 8).forEach(function (p) { out.push({ g: 'Jump to', label: p[1], sub: p[2], icon: 'arrow', h: href(p[0]), run: function () { window.GreyPage.go(p[0]); } }); });
      out.push({ g: 'Luca', label: 'Ask Luca anything', sub: 'Your personal shopper on the exchange', icon: 'spark', run: function () { askLuca(''); } });
      return out;
    }
    if (!brand) {
      var s = G.search(q, 6);
      s.compounds.forEach(function (c) { out.push(compItem(c, 'Compounds')); });
      s.vendors.slice(0, 6).forEach(function (v) { out.push({ g: 'Vendors', label: v.name, sub: v.region + ' · ' + v.listing_count + ' listings', meta: OB.scoreChip(v.grey_score, { bare: true }), mono: v, h: href('vendor', { slug: v.slug }), key: 'vendor:' + v.slug, run: function () { window.GreyPage.go('vendor', { slug: v.slug }); } }); });
      if (s.compounds[0]) { var c0 = s.compounds[0]; out.push({ g: 'Actions', label: 'Add ' + c0.name + ' to my Bid List', sub: '10 vials · ' + c0.sizes[c0.sizes.length - 1], icon: 'plus', run: function () { OB.addBid(c0.name, c0.sizes[c0.sizes.length - 1], 10); } }); }
    }
    act.concat(pagesList().map(function (p) { return { label: p[1], sub: p[2], icon: 'arrow', h: href(p[0]), run: function () { window.GreyPage.go(p[0]); } }; }))
      .filter(function (a) { return (a.label + ' ' + a.sub).toLowerCase().indexOf(ql) >= 0; }).slice(0, 5).forEach(function (a) { a.g = a.g || 'Go'; out.push(a); });
    out.push({ g: 'Luca', label: 'Ask Luca: \u201c' + q.trim() + '\u201d', sub: 'He answers with sources from the exchange', icon: 'spark', run: function () { askLuca(q.trim()); } });
    return out;
  }
  function compItem(c, g) {
    return { g: g, label: c.name, sub: c.category + ' · ' + c.vendor_count + ' vendors', meta: '<span class="ob-num">' + F.mg(c.min_price_mg) + '</span>', sym: OB.sym(c), h: href('compound', { slug: c.slug }), key: 'compound:' + c.slug, run: function () { window.GreyPage.go('compound', { slug: c.slug }); } };
  }
  function cmdRender() {
    var q = $('#ob-cmdk-q').value, list = $('#ob-cmdk-list');
    cmd.items = cmdResults(q); cmd.sel = Math.min(cmd.sel, cmd.items.length - 1); if (cmd.sel < 0) cmd.sel = 0;
    var g = null, h = '';
    cmd.items.forEach(function (it, i) {
      if (it.g !== g) { if (g !== null) h += '</div>'; g = it.g; h += '<div class="ob-cmdk__g" role="group" aria-label="' + esc(g) + '"><p class="ob-cmdk__gh" aria-hidden="true">' + esc(g) + '</p>'; }
      var lead = it.sym ? '<span class="ob-sym">' + esc(it.sym) + '</span>' : it.mono ? OB.mono(it.mono) : '<span class="ob-cmdk__ic">' + (ICON[it.icon] || ICON.arrow) + '</span>';
      /* results with a page are real links (Luca and a cmd-click both see where they go); actions stay options */
      var tag = it.h ? 'a' : 'div', attrs = it.h ? ' href="' + esc(it.h) + '" tabindex="-1"' + (it.key ? ' data-luca="' + esc(it.key) + '"' : '') : '';
      h += '<' + tag + attrs + ' class="ob-cmdk__it' + (i === cmd.sel ? ' is-sel' : '') + '" role="option" id="ob-cmdk-o' + i + '" aria-selected="' + (i === cmd.sel) + '" data-i="' + i + '">' + lead +
        '<span class="ob-cmdk__tx"><b>' + esc(it.label) + '</b><small>' + esc(it.sub || '') + '</small></span>' + (it.meta || '') + '</' + tag + '>';
    });
    if (g !== null) h += '</div>';
    list.innerHTML = h || '<p class="ob-cmdk__none">Nothing matches. Try a compound, a vendor or a country.</p>';
    $('#ob-cmdk-q').setAttribute('aria-activedescendant', cmd.items.length ? 'ob-cmdk-o' + cmd.sel : '');
  }
  function cmdMove(d) {
    if (!cmd.items.length) return;
    cmd.sel = (cmd.sel + d + cmd.items.length) % cmd.items.length;
    $$('.ob-cmdk__it').forEach(function (e) { var on = +e.getAttribute('data-i') === cmd.sel; e.classList.toggle('is-sel', on); e.setAttribute('aria-selected', on); if (on) e.scrollIntoView({ block: 'nearest' }); });
    $('#ob-cmdk-q').setAttribute('aria-activedescendant', 'ob-cmdk-o' + cmd.sel);
  }
  function cmdRun(i) { var it = cmd.items[i]; if (!it) return; closeCmdk(true); setTimeout(function () { it.run(); }, 10); }
  function openCmdk(prefill) {
    var k = $('#ob-cmdk'); if (!k) return; closePop(); closeMenu();
    if (drawerKind) closeDrawer(true);
    cmd.opener = document.activeElement; k.hidden = false; requestAnimationFrame(function () { k.classList.add('is-open'); });
    var inp = $('#ob-cmdk-q'); inp.value = prefill || ''; cmd.sel = 0; cmdRender(); inp.focus();
    document.documentElement.classList.add('ob-lock'); OB.layout();
  }
  function closeCmdk(silent) {
    var k = $('#ob-cmdk'); if (!k || k.hidden) return;
    k.classList.remove('is-open'); k.hidden = true; document.documentElement.classList.remove('ob-lock'); OB.layout();
    if (!silent && cmd.opener && document.contains(cmd.opener)) try { cmd.opener.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
  OB.openCmdk = openCmdk;
  function askLuca(q) {
    if (q) G.emit('luca:ask', { question: q });
    else if (window.Luca && window.Luca.open) window.Luca.open();
    if (!window.Luca) OB.toast('Luca isn\u2019t loaded on this page yet. Pick a Luca in the switcher to talk to him.', { kind: 'warn', ms: 4200 });
  }
  OB.askLuca = askLuca;

  /* ================= mobile menu ================= */
  function closeMenu() { var m = $('#ob-menu'); if (!m || m.hidden) return; m.hidden = true; var b = $('[data-act="menu"]'); if (b) { b.setAttribute('aria-expanded', 'false'); b.innerHTML = ICON.menu; } document.documentElement.classList.remove('ob-lock'); OB.layout(); }
  function toggleMenu() {
    var m = $('#ob-menu'), b = $('[data-act="menu"]'); if (!m) return;
    if (!m.hidden) { closeMenu(); return; }
    closePop(); closeCmdk(true); if (drawerKind) closeDrawer(true);   // one layer at a time, as openDrawer and openCmdk do
    m.hidden = false; b.setAttribute('aria-expanded', 'true'); b.innerHTML = ICON.close; document.documentElement.classList.add('ob-lock'); OB.layout();
  }

  /* ================= reveal on scroll ================= */
  var io = null;
  function reveal(root) {
    var els = $$('.rv', root);
    if (OB.reduced() || !('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('is-in'); }); return; }
    if (!io) io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    els.forEach(function (e) { io.observe(e); });
  }
  OB.reveal = reveal;

  /* ================= count-up numbers ================= */
  OB.countUp = function (root) {
    $$('[data-count-to]', root).forEach(function (el) {
      var to = parseFloat(el.getAttribute('data-count-to')), dp = +(el.getAttribute('data-dp') || 0), pre = el.getAttribute('data-pre') || '', suf = el.getAttribute('data-suf') || '';
      var fmtN = function (v) { return pre + v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }) + suf; };
      if (OB.reduced()) { el.textContent = fmtN(to); return; }
      var t0 = null, D = 1400;
      (function f(t) { if (!t0) t0 = t; var u = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - u, 4); el.textContent = fmtN(to * e); if (u < 1 && document.contains(el)) requestAnimationFrame(f); })(performance.now());
    });
  };

  /* ================= delegated actions ================= */
  var ACT = {
    'cmdk': function () { openCmdk(); },
    'cmdk-close': function () { closeCmdk(); },
    'open-bidlist': function () { openDrawer('bidlist'); },
    'open-cart': function () { openDrawer('cart'); },
    'close-drawer': function () { closeDrawer(); },
    'close-drawer-nav': function () { closeDrawer(true); },
    'menu': function () { toggleMenu(); },
    'qty': function (el) {
      var w = el.closest('.ob-qty'), i = w.querySelector('input'), min = +(i.min || 1);
      i.value = Math.max(min, Math.min(9999, (parseInt(i.value, 10) || 1) + (+el.getAttribute('data-d'))));
      i.dispatchEvent(new Event('change', { bubbles: true }));
    },
    'bl-remove': function (el) { var li = el.closest('[data-bl-c]'); G.bidList.remove(li.getAttribute('data-bl-c'), li.getAttribute('data-bl-s')); OB.say('Removed from Bid List'); },
    'bl-clear': function () { G.bidList.clear(); OB.toast('Bid List cleared'); },
    'bl-send': function (el) { OB.sendBid({ max: +el.getAttribute('data-max') || 5 }); },
    'cart-remove': function (el) { G.cart.remove(el.closest('[data-listing]').getAttribute('data-listing')); OB.say('Removed from cart'); },
    'cart-send-bid': function () { OB.sendFromCart(); },
    'cart-to-bid': function () { var n = G.cart.items().length; G.cart.toBidList(); G.cart.clear(); OB.toast(F.plural(n, 'line') + ' moved to your Bid List'); openDrawer('bidlist'); },
    'pick-bid': function (el) { OB.bidPicker(el, el.getAttribute('data-c')); },
    'lbid': function (el) {
      var w = el.closest('[data-listing]'), l = G.listing(w.getAttribute('data-listing')); if (!l) return;
      OB.addBid(l.compound, l.size, OB.qtyOf(w));
    },
    'lcart': function (el) { var w = el.closest('[data-listing]'); OB.addCart(w.getAttribute('data-listing'), OB.qtyOf(w)); },
    'luca-input': function () { /* handled by submit */ }
  };
  OB.ACT = ACT;
  function onClick(e) {
    var ask = e.target.closest('[data-luca-ask]');
    if (ask && ask.closest('.ob-hdr, .ob-main, .ob-menu, .ob-drawer, .ob-cmdk, .ob-pop, .ob-modal')) {
      // Brief: pages emit luca:ask. Only asks inside this page's own UI are handled here (Luca's own chips are left to the shell);
      // stopImmediatePropagation keeps the shell's later document click listener from asking a second time.
      e.preventDefault(); e.stopImmediatePropagation(); askLuca(ask.getAttribute('data-luca-ask')); return;
    }
    var a = e.target.closest('[data-act]');
    if (a && !a.disabled && ACT[a.getAttribute('data-act')]) { if (a.tagName !== 'A' || a.getAttribute('data-act') !== 'close-drawer-nav') e.preventDefault(); ACT[a.getAttribute('data-act')](a, e); return; }
    var p = $('#ob-pop'); if (p && !p.hidden && !p.contains(e.target) && e.target !== popFor && !(popFor && popFor.contains(e.target))) closePop();
    var m = $('#ob-menu'); if (m && !m.hidden && e.target.closest('#ob-menu a')) closeMenu();
  }
  function onChange(e) {
    var t = e.target, k = t.getAttribute && t.getAttribute('data-act-change');
    if (k === 'bl-qty') { var li = t.closest('[data-bl-c]'); G.bidList.setQty(li.getAttribute('data-bl-c'), li.getAttribute('data-bl-s'), t.value); }
    if (k === 'cart-qty') { G.cart.setQty(t.closest('[data-listing]').getAttribute('data-listing'), t.value); }
  }
  function trap(container, e) {
    var f = $$('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])', container).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return; var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function onKey(e) {
    var k = $('#ob-cmdk'), open = k && !k.hidden;
    if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (open) closeCmdk(); else openCmdk(); return; }
    if (open) {
      if (e.key === 'Escape') { e.preventDefault(); closeCmdk(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); cmdMove(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); cmdMove(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); cmdRun(cmd.sel); }
      else if (e.key === 'Tab') trap($('.ob-cmdk__panel'), e);
      return;
    }
    var p = $('#ob-pop');
    if (e.key === 'Escape') {
      if (p && !p.hidden) { closePop(true); return; }
      if (drawerKind) { closeDrawer(); return; }
      var m = $('#ob-menu'); if (m && !m.hidden) { closeMenu(); var mb = $('[data-act="menu"]'); if (mb) mb.focus(); return; }
    }
    if (e.key === 'Tab' && drawerKind) trap($('#ob-drawer'), e);
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && !e.metaKey && !e.ctrlKey) { e.preventDefault(); openCmdk(); }
  }

  /* ================= start ================= */
  OB.start = function () {
    shell();
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', onKey);
    $('#ob-cmdk-q').addEventListener('input', function () { cmd.sel = 0; cmdRender(); });
    $('#ob-cmdk-list').addEventListener('click', function (e) {
      var it = e.target.closest('[data-i]'); if (!it) return;
      if (it.tagName === 'A' && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return;   // let the browser open it in a new tab
      e.preventDefault(); cmdRun(+it.getAttribute('data-i'));
    });
    $('#ob-cmdk-list').addEventListener('mousemove', function (e) { var it = e.target.closest('[data-i]'); if (it && +it.getAttribute('data-i') !== cmd.sel) { cmd.sel = +it.getAttribute('data-i'); cmdMove(0); } });
    G.on('bidlist:change', function () { updateCounts(); if (drawerKind === 'bidlist') renderDrawer(); });
    G.on('cart:change', function () { updateCounts(); if (drawerKind === 'cart') renderDrawer(); });
    window.addEventListener('hashchange', render);
    var hdr = $('#ob-hdr'), lastY = 0;
    window.addEventListener('scroll', function () { var y = window.scrollY; hdr.classList.toggle('is-scrolled', y > 8); lastY = y; }, { passive: true });
    window.addEventListener('resize', function () { closePop(); if (window.innerWidth > 1240) closeMenu(); });
    render();
  };
})();

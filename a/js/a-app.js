/* The Grey · Option A "Elevated": app shell. Hash router, window.GreyPage adapter, header, Bid List + Cart drawers,
   search palette, add-to-Bid-List popover, modal, delegated actions, Grey events, Luca fallback. */
(function () {
  'use strict';
  var G = window.Grey, A = window.GA, F = G.fmt, esc = F.esc, I = A.icon, P = A.pages;
  var view = document.getElementById('view');
  var cur = null, ctrl = null, firstRender = true, lastFocus = null;
  var MAIN = { vendor: 'slug', compound: 'slug', bid: 'id', track: 'order' };

  /* ---------------- routing ---------------- */
  function parse(h) {
    h = (h == null ? location.hash : h).replace(/^#\/?/, '');
    var q = '', i = h.indexOf('?'); if (i >= 0) { q = h.slice(i + 1); h = h.slice(0, i); }
    var seg = h.split('/').filter(Boolean).map(function (s) { try { return decodeURIComponent(s); } catch (e) { return s; } });
    var route = seg[0] || 'home', params = {};
    if (MAIN[route] && seg[1]) params[MAIN[route]] = seg[1];
    new URLSearchParams(q).forEach(function (v, k) { params[k] = v; });
    if (route === 'compliances') { route = 'about'; params.s = params.s || 'verify'; }
    if (route === 'search') { route = 'vendors'; }
    return { route: route, params: params };
  }
  function href(route, params) {
    params = Object.assign({}, params || {});
    route = route || 'home';
    var path = route === 'home' ? '' : route, key = MAIN[route];
    if (key && params[key] != null) { path += '/' + encodeURIComponent(params[key]); delete params[key]; }
    if (route === 'vendor' && params.slug == null && params.vendor) { path += '/' + encodeURIComponent(params.vendor); delete params.vendor; }
    var qs = Object.keys(params).filter(function (k) { return params[k] !== '' && params[k] != null && params[k] !== false; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    return '#/' + path + (qs ? '?' + qs : '');
  }
  A.href = href;
  /* Pages mount on the persistent #view element; listeners a page adds to it while mounting belong to that route and are
     removed on the next render (otherwise every visit stacked another handler: one tap ran once per earlier visit). */
  var pageL = [], mounting = false, addL = view.addEventListener;
  view.addEventListener = function (t, fn, o) { if (mounting) pageL.push([t, fn, o]); return addL.call(view, t, fn, o); };
  function dropPageListeners() { pageL.forEach(function (l) { view.removeEventListener(l[0], l[1], l[2]); }); pageL = []; }
  A.go = function (route, params) { var h = href(route, params); if (location.hash === h) render(); else location.hash = h; };
  /* keep the URL (and GreyPage.params) in step with in-page filter state without re-rendering */
  A.replaceParams = function (route, params) {
    if (!cur || cur.route !== route) return;
    var h = href(route, params);
    cur.params = Object.assign({}, params); GP.params = cur.params;
    if (location.hash !== h) { try { history.replaceState(history.state, '', h); } catch (e) { /* file:// */ } }
  };

  function render() {
    var r = parse(), page = P[r.route];
    var same = cur && cur.route === r.route && (!MAIN[r.route] || cur.params[MAIN[r.route]] === r.params[MAIN[r.route]]);
    closeAll(true); unspot();   // every route change starts clean: no drawer, dialog, menu, popover or spotlight left over
    if (ctrl && ctrl.destroy) { try { ctrl.destroy(); } catch (e) { console.error(e); } }
    ctrl = null;
    if (!page) { page = { title: 'Not found', render: function () { return A.notFound('Page not found', 'That page isn’t part of this preview.', '#/', 'Back to home'); } }; }
    cur = { route: P[r.route] ? r.route : 'home', params: r.params };
    GP.route = cur.route; GP.params = cur.params;
    dropPageListeners();
    view.innerHTML = page.render(r.params);
    if (!same && !A.reduced) { view.classList.remove('view-anim'); void view.offsetWidth; view.classList.add('view-anim'); }
    mounting = true;
    try { ctrl = page.mount ? (page.mount(view, r.params) || {}) : {}; } catch (e) { console.error(e); ctrl = {}; }
    mounting = false;
    var t = typeof page.title === 'function' ? page.title(r.params) : page.title;
    document.title = (t ? t + ' · ' : '') + 'The Grey · Elevated · Concept preview';
    document.querySelectorAll('.nav a[data-nav]').forEach(function (a) {
      var on = a.dataset.nav === cur.route || (a.dataset.nav === 'vendors' && cur.route === 'vendor') || (a.dataset.nav === 'compounds' && cur.route === 'compound') || (a.dataset.nav === 'bidding' && cur.route === 'bid');
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    A.observe(view); A.parallax(document);
    if (!same && !firstRender) {
      window.scrollTo(0, 0);
      try { view.focus({ preventScroll: true }); } catch (e) { /* old browsers */ }
    }
    firstRender = false;
    G.emit('page:change', { route: cur.route, params: cur.params, option: 'a' });
  }

  /* ---------------- GreyPage adapter ---------------- */
  function visible(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest('[inert]') || el.closest('[hidden]')) return false;
    var r = el.getBoundingClientRect(); if (!r.width && !r.height) return false;
    var cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none';
  }
  function inViewport(el) { var r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }
  /* the element a user actually sees for a target: a vendor card's score breakdown only shows on hover / "Score" tap,
     so until then the card itself is the visible thing; hidden children (size variants) map to their visible card */
  function shown(el) {
    if (el.classList.contains('breakdown')) {
      var card = el.closest('.vcard');
      if (card && !card.classList.contains('show-bd') && !(A.hover && card.matches(':hover'))) return visible(card) ? card : null;
    }
    if (visible(el)) return el;
    for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if ((p.hasAttribute('data-luca') || /\b(lcard|vcard|orow|bcard|ccard|coacard|vrow|rk)\b/.test(p.className)) && visible(p)) return p;
    }
    return null;
  }
  var GP = window.GreyPage = {
    option: 'a', name: 'Elevated', route: 'home', params: {},
    go: function (route, params) { A.go(route, params); },
    href: href,
    target: function (key) {
      if (!key) return null;
      key = String(key);
      /* C1: while a drawer is open, Luca's "bidlist" / "cart" target is the open drawer panel, not the covered header button */
      if ((key === 'bidlist' || key === 'cart') && open.drawer === key) return document.getElementById('drawer-' + key);
      var els = Array.prototype.slice.call(document.querySelectorAll('[data-luca="' + key.replace(/["\\]/g, '\\$&') + '"]'));
      var vis = [];
      els.forEach(function (e) { var s2 = shown(e); if (s2 && vis.indexOf(s2) < 0) vis.push(s2); });
      if (vis.length) return vis.filter(inViewport)[0] || vis[0];
      if (/^listing:/.test(key) && cur && cur.route === 'vendor') { var li = G.listing(key.slice(8)); if (li && li.vendor_slug === cur.params.slug) { var tb = document.getElementById('tab-listings'); if (visible(tb)) return tb; } }
      if (key === 'search') return document.querySelector('.searchbtn');
      if (/^nav:/.test(key)) { var mb = document.querySelector('.menu-btn'); if (visible(mb)) return mb; }
      if (/^vendor:/.test(key)) { var b = document.querySelector('.breakdown[data-luca="score:' + key.slice(7) + '"]'); if (b) return b.closest('.vcard'); }
      return els[0] || null;
    },
    openBidList: function () { openDrawer('bidlist'); },
    openCart: function () { openDrawer('cart'); },
    /* light one item inside a figure (see spotlight below); returns the lit element or null */
    spotlight: function (key, item, opts) { return spotlight(key, item, opts); },
    /* drawers, palette, menu, dialog, popover and spotlight, all at once */
    closeLayers: function () { closeAll(true); unspot(); },
    filter: function (params) {
      params = params || {};
      if (ctrl && ctrl.filter) { try { if (ctrl.filter(params)) return true; } catch (e) { console.error(e); } }
      var c = params.compound ? G.compound(params.compound) : null;
      var vendorish = params.region || params.minScore || params.worldwide || params.ship || params.pay || params.coa;
      if (c && !vendorish && (params.size || params.inStock != null || cur.route === 'compounds' || cur.route === 'compound')) { var q = { slug: c.slug }; if (params.size) q.size = String(params.size).replace(/^(\d+)$/, '$1mg'); if (params.sort) q.sort = params.sort; A.go('compound', q); return true; }
      var p = {};
      if (c) p.compound = c.slug;
      if (params.minScore != null) p.min = params.minScore;
      if (params.region) p.region = params.region;
      if (params.worldwide) p.ship = 'ww';
      if (params.ship) p.ship = params.ship;
      if (params.sort) p.sort = params.sort;
      if (params.q || params.search) p.q = params.q || params.search;
      if (params.coa) p.coa = params.coa;
      if (params.pay) p.pay = params.pay;
      A.go('vendors', p); return true;
    }
  };

  /* ---------------- spotlight ----------------
     GreyPage.spotlight(key, item, {ms}) lights one item inside a figure so Luca can show it, not just the whole chart:
       heatmap   'US' | 'United States'           pins that region's tooltip and its row in the region list
       rankings  vendor slug | name               rising   compound slug | name
       signals   0-based index | label            scatter  listing id | vendor slug | name (compound page)
     Items carry data-spot="<id>|<alias>|…" (lower-case words). It returns the lit element, or null when the figure or the
     item isn't on this page. spotlight(key) / spotlight() clears it, as do a route change and the next spotlight;
     {ms} clears it after that long. Same contract as option C. */
  var lit = null, litT = 0;
  var SPOT_ALIAS = { map: 'heatmap', 'heat map': 'heatmap', 'heat-map': 'heatmap', plot: 'scatter', 'price-vs-score': 'scatter', distribution: 'scatter', ranking: 'rankings', trends: 'rising', trending: 'rising', signal: 'signals' };
  function spotNorm(x) { return String(x == null ? '' : x).toLowerCase().replace(/&/g, ' and ').replace(/[\u2019']/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  A.spotTokens = function () { return Array.prototype.slice.call(arguments).filter(function (x) { return x != null && x !== ''; }).map(spotNorm).join('|'); };
  function unspot() {
    clearTimeout(litT); litT = 0;
    if (!lit) return;
    var was = lit; lit = null;
    was.els.forEach(function (e) { e.classList.remove('is-lit'); });
    if (was.off) { try { was.off(); } catch (e) { console.error(e); } }
  }
  function spotlight(key, item, opts) {
    opts = opts || {};
    unspot();
    key = String(key == null ? '' : key).trim().toLowerCase().replace(/^figure:/, '');
    key = SPOT_ALIAS[key] || key;
    var want = spotNorm(item);
    if (!key || !want) return null;
    var root = Array.prototype.slice.call(document.querySelectorAll('[data-luca-figure="' + key.replace(/["\\]/g, '') + '"],[data-luca="' + key.replace(/["\\]/g, '') + '"]')).filter(visible)[0];
    if (!root) return null;
    var all = Array.prototype.slice.call(root.querySelectorAll('[data-spot]')), toks = function (e) { return e.getAttribute('data-spot').split('|'); };
    // exact token, then a word prefix (2+ letters: 'a' must not light America), then a substring (3+ letters)
    var hit = all.filter(function (e) { return toks(e).indexOf(want) >= 0; })[0] ||
      (want.length >= 2 ? all.filter(function (e) { return toks(e).some(function (t) { return t.indexOf(want) === 0; }); })[0] : null) ||
      (want.length >= 3 ? all.filter(function (e) { return toks(e).some(function (t) { return t.indexOf(want) >= 0; }); })[0] : null);
    if (!hit) return null;
    var id = toks(hit)[0], els = all.filter(function (e) { return toks(e)[0] === id; }), off = null;
    els.forEach(function (e) { e.classList.add('is-lit'); });
    // the page's own hook: the heat map pins its tooltip, the scatter shows the dot's
    if (ctrl && ctrl.spotlight) { try { off = ctrl.spotlight(key, id, els) || null; } catch (e) { console.error(e); } }
    lit = { key: key, id: id, els: els, off: typeof off === 'function' ? off : null };
    if (opts.ms > 0) litT = setTimeout(unspot, opts.ms);
    return els.filter(visible)[0] || els[0];
  }

  /* ---------------- header + counts ---------------- */
  var hdr = document.getElementById('hdr');
  function onScroll() { hdr.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  var lastCounts = { bidlist: -1, cart: -1 };
  function counts() {
    var c = { bidlist: G.bidList.count(), cart: G.cart.count() };
    Object.keys(c).forEach(function (k) {
      document.querySelectorAll('[data-count="' + k + '"]').forEach(function (el) {
        el.textContent = c[k]; el.classList.toggle('is-zero', !c[k]);
        if (lastCounts[k] >= 0 && c[k] !== lastCounts[k] && !A.reduced) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
      });
    });
    var bb = document.querySelector('.bagbtn'), cb = document.querySelector('[data-act="open-cart"]');
    if (bb) bb.setAttribute('aria-label', 'Open Bid List, ' + F.plural(c.bidlist, 'item'));
    if (cb) cb.setAttribute('aria-label', 'Open cart, ' + F.plural(c.cart, 'vial'));
    lastCounts = c;
  }

  /* ---------------- overlays: drawers, palette, menu, popover, modal ---------------- */
  var scrim = document.getElementById('scrim');
  var open = { drawer: null, palette: false, menu: false, modal: false, pop: false };
  function focusables(root) { return Array.prototype.slice.call(root.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')).filter(function (e) { return e.offsetParent !== null || e === document.activeElement; }); }
  function show(el, on) {
    var was = el.classList.contains('is-open');
    el.classList.toggle('is-open', on);
    /* aria-modal only while open: a closing drawer or menu is still on screen for its .35-.6s exit, and a shell that
       watches for big page modals (Luca 2 gates himself and stops a tour) must not mistake it for an open one */
    if (on) { el.removeAttribute('inert'); el.setAttribute('data-luca-avoid', ''); el.setAttribute('aria-modal', 'true'); } else { el.setAttribute('inert', ''); el.removeAttribute('data-luca-avoid'); el.removeAttribute('aria-modal'); }
    if (was !== on) A.layout();
  }
  function anyOpen() { return open.drawer || open.palette || open.menu || open.modal; }
  function lockScrim() { scrim.classList.toggle('is-on', !!(open.drawer || open.palette || open.modal)); }
  function remember() { if (!anyOpen()) lastFocus = document.activeElement; }
  function restore() { if (!anyOpen() && lastFocus && lastFocus.isConnected) { try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* noop */ } lastFocus = null; } }

  function openDrawer(name) {
    remember(); closePop();
    if (open.palette) closePalette(true); if (open.menu) closeMenu(true); if (open.modal) closeModal(true);
    ['bidlist', 'cart'].forEach(function (n) { show(document.getElementById('drawer-' + n), n === name); });
    open.drawer = name; drawDrawer(); lockScrim();
    var d = document.getElementById('drawer-' + name);
    setTimeout(function () { var f = d.querySelector('.drawer__h .iconbtn'); if (f) f.focus(); }, 60);
  }
  function closeDrawer(silent) {
    if (!open.drawer) return;
    show(document.getElementById('drawer-' + open.drawer), false); open.drawer = null; lockScrim(); if (!silent) restore();
  }
  function drawDrawer() {
    if (open.drawer === 'bidlist') {
      var items = G.bidList.items(), body = document.getElementById('dbl-body'), foot = document.getElementById('dbl-foot');
      if (!items.length) {
        body.innerHTML = '<div class="dempty"><img src="img/foundation-trust-a.webp" alt=""><h3>Your Bid List is empty</h3><p>Add compounds from any listing, then send one request to every vendor that stocks all of it.</p><div class="chipset" style="justify-content:center">' + ['BPC-157', 'Retatrutide', 'TB-500'].map(function (n) { var c = G.compound(n); return '<button type="button" class="pick" data-act="bl-quick" data-compound="' + c.slug + '">' + I('plus', 'i--sm') + esc(n) + ' 10mg × 10</button>'; }).join('') + '</div></div>';
        foot.innerHTML = '<div class="acts" style="margin-top:0"><a class="btn btn--dark btn--sm full" href="#/compounds">Browse compounds</a></div>';
        return;
      }
      var m = G.bidList.match(), n = m.vendors.length, sb = A.sendBasis(m);
      var low = n ? m.vendors.slice().sort(function (a, b) { return a.total - b.total; })[0] : null;
      body.innerHTML = '<div class="bl-items" style="margin-top:0">' + items.map(A.blRow).join('') + '</div>' +
        '<div class="dmatch">' + (n ? '<b>' + n + ' verified ' + (n === 1 ? 'vendor has' : 'vendors have') + ' everything</b><div style="font-size:12.5px;margin-top:4px">Lowest listed total: <b>' + F.usd(low.total) + '</b> · ' + esc(low.vendor.name) + '</div><div class="vs">' + m.vendors.slice(0, 8).map(function (x) { return A.avatar(x.vendor); }).join('') + (n > 8 ? '<span style="margin-left:8px;font-size:12px;align-self:center">+' + (n - 8) + '</span>' : '') + '</div>' +
          '<p class="dmatch__note">' + esc(sb.note) + '</p>' :
          '<b>No single vendor has every item in stock.</b><div style="font-size:12.5px;margin-top:6px">' + m.blocking.slice().sort(function (a, b) { return a.carriedBy - b.carriedBy; }).map(function (b) { return esc(b.item.compound + ' ' + b.item.size) + ': ' + b.carriedBy + ' carry it'; }).join(' · ') + '</div>') + '</div>';
      foot.innerHTML = '<div class="row"><span class="muted">' + F.plural(items.length, 'item') + ' · ' + A.vials(G.bidList.vials()) + '</span><button type="button" class="clearall" data-act="bl-clear" data-luca-noclick>Clear</button></div>' +
        '<div class="acts">' + (n ? '<button type="button" class="btn btn--green btn--sm full" data-act="bl-send" data-max="0">' + I('send', 'i--sm') + esc(sb.label) + '</button>' : '<button type="button" class="btn btn--dark btn--sm full" data-luca-ask="My Bid List has no full match. What should I change?">' + I('sparkle', 'i--sm') + 'Ask Luca to fix the match</button>') +
        '<a class="btn btn--soft btn--sm" href="#/bidding" data-act="close-after">Bidding page</a><a class="btn btn--soft btn--sm" href="#/compounds" data-act="close-after">Add more</a></div>';
    } else if (open.drawer === 'cart') {
      var groups = G.cart.byVendor(), cb = document.getElementById('dc-body'), cf = document.getElementById('dc-foot');
      if (!groups.length) {
        cb.innerHTML = '<div class="dempty"><img src="img/compliances-verified-vendor-img.webp" alt=""><h3>Your cart is empty</h3><p>Buy straight from a listing at its listed price, or send a Bid List out and let vendors compete.</p></div>';
        cf.innerHTML = '<div class="acts" style="margin-top:0"><a class="btn btn--dark btn--sm" href="#/compounds" data-act="close-after">Browse compounds</a><a class="btn btn--soft btn--sm" href="#/bidding" data-act="close-after">Start a bid</a></div>';
        return;
      }
      cb.innerHTML = groups.map(function (g) {
        return '<div class="dgroup" data-luca="vendor:' + g.vendor.slug + '"><div class="dgroup__h"><b>' + esc(g.vendor.name) + '</b><span>' + A.shipDays(g.vendor) + '</span></div>' + g.items.map(function (it) {
          var l = it.listing;
          return '<div class="dline" data-luca="listing:' + esc(l.id) + '"><div><b>' + esc(l.compound) + ' <span class="muted" style="font-weight:500">' + esc(l.size) + '</span></b><small>' + F.usd(l.price_vial) + '/vial · ' + F.usd(it.subtotal) + '</small></div>' +
            '<span class="qty qty--sm" data-qty data-cart="' + esc(l.id) + '"><button type="button" data-act="qty-dec" aria-label="Decrease">' + I('minus', 'i--sm') + '</button><input type="number" min="1" max="9999" value="' + it.qty + '" aria-label="Quantity of ' + esc(l.compound + ' ' + l.size) + '"><button type="button" data-act="qty-inc" aria-label="Increase">' + I('plus', 'i--sm') + '</button></span>' +
            '<button type="button" class="xbtn" data-act="cart-remove" data-listing="' + esc(l.id) + '" aria-label="Remove ' + esc(l.compound + ' ' + l.size) + '">' + I('close', 'i--sm') + '</button></div>';
        }).join('') + '</div>';
      }).join('');
      cf.innerHTML = '<div class="row"><span class="muted">Subtotal · ' + groups.length + ' ' + (groups.length === 1 ? 'vendor' : 'vendors') + '</span><b>' + F.usd(G.cart.total()) + '</b></div>' +
        '<div class="acts"><a class="btn btn--dark btn--sm full" href="#/checkout" data-act="close-after" data-luca="checkout">Checkout ' + I('arrow', 'i--go') + '</a><a class="btn btn--soft btn--sm" href="#/cart" data-act="close-after">View cart</a><button type="button" class="btn btn--soft btn--sm" data-act="cart-to-bid">' + I('gavel', 'i--sm') + 'Make it a bid</button></div>' +
        '<p class="muted" style="font-size:11.5px;margin-top:10px;line-height:1.5"><b style="color:var(--ink)">Make it a bid:</b> every vendor who stocks all of it gets 24 hours to beat these prices. You never name a price. No payment is taken in this preview.</p>';
    }
  }

  var pal = document.getElementById('palette'), palIn = document.getElementById('pal-input'), palList = document.getElementById('pal-list');
  var palBind = A.bindSuggest(palIn, palList, { prefix: 'psg', done: function () { closePalette(); } });
  var stopPalTw = null;
  function openPalette() {
    remember(); closePop(); if (open.drawer) closeDrawer(true); if (open.menu) closeMenu(true);
    open.palette = true; show(pal, true); lockScrim(); palIn.value = ''; palBind.render();
    setTimeout(function () { palIn.focus(); }, 30);
  }
  function closePalette(silent) { if (!open.palette) return; open.palette = false; show(pal, false); lockScrim(); if (stopPalTw) stopPalTw(); if (!silent) restore(); }

  var menu = document.getElementById('menu');
  function openMenu() { if (open.menu) return; remember(); open.menu = true; show(menu, true); document.querySelector('.menu-btn').setAttribute('aria-expanded', 'true'); setTimeout(function () { var b = menu.querySelector('.iconbtn'); if (b) b.focus(); }, 40); }
  function closeMenu(silent) { if (!open.menu) return; open.menu = false; show(menu, false); document.querySelector('.menu-btn').setAttribute('aria-expanded', 'false'); if (!silent) restore(); }

  var modal = document.getElementById('modal'), modalBox = document.getElementById('modal-box');
  function openModal(html, label) {
    remember(); closePop(); if (open.drawer) closeDrawer(true);
    modalBox.innerHTML = '<button type="button" class="iconbtn modal__close" data-act="close-all" aria-label="Close">' + I('close') + '</button>' + html;
    modal.setAttribute('aria-label', label || 'Details');
    open.modal = true; show(modal, true); lockScrim(); A.observe(modalBox);
    setTimeout(function () { var b = modalBox.querySelector('.modal__close'); if (b) b.focus(); }, 40);
  }
  function closeModal(silent) { if (!open.modal) return; open.modal = false; show(modal, false); lockScrim(); if (!silent) restore(); }
  A.openModal = openModal;

  var pop = document.getElementById('pop'), popFor = null;
  function openPop(btn, compound) {
    var c = G.compound(compound); if (!c) return;
    popFor = btn;
    var size = c.sizes[c.sizes.length - 1];
    pop.innerHTML = '<h4>' + esc(c.name) + '</h4><p class="muted" style="font-size:12.5px;margin-top:4px">' + A.cstats(c).vendors + ' vendors list it · goes to every vendor that stocks your whole list</p>' +
      '<div class="row"><span class="micro">Size</span><div class="seg" role="group" aria-label="Vial size">' + c.sizes.map(function (z) { return '<button type="button" data-act="pop-size" data-size="' + z + '" aria-pressed="' + (z === size) + '">' + z + '</button>'; }).join('') + '</div></div>' +
      '<div class="row"><span class="micro">Vials</span>' + A.qty(10) + '</div>' +
      '<button type="button" class="btn btn--dark btn--sm btn--block" data-act="pop-add" data-luca="bidlist-add" data-compound="' + c.slug + '">' + I('plus', 'i--sm') + 'Add to Bid List</button>' +
      '<a class="linkbtn" style="margin-top:12px" href="#/compound/' + c.slug + '">Compare every offer ' + I('arrow', 'i--sm') + '</a>';
    pop.dataset.size = size;
    var r = btn.getBoundingClientRect(), w = 280;
    var left = Math.max(12, Math.min(document.documentElement.clientWidth - w - 12, r.left + r.width / 2 - w / 2));
    var top = r.bottom + window.scrollY + 10;
    if (r.bottom + 300 > innerHeight - 110 && r.top > 320) top = r.top + window.scrollY - 10 - 290;
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
    pop.classList.add('is-open'); pop.setAttribute('data-luca-avoid', ''); open.pop = true; A.layout();
    setTimeout(function () { var b = pop.querySelector('[data-act="pop-add"]'); if (b) b.focus(); }, 30);
  }
  function closePop() { if (!open.pop) return; pop.classList.remove('is-open'); pop.removeAttribute('data-luca-avoid'); open.pop = false; A.layout(); setTimeout(function () { if (!open.pop) { pop.style.top = '0px'; pop.innerHTML = ''; } }, 400); if (popFor && popFor.isConnected && pop.contains(document.activeElement)) popFor.focus(); popFor = null; }

  function closeAll(silent) { closePop(); closeModal(true); closePalette(true); closeMenu(true); closeDrawer(true); if (!silent) restore(); }
  A.closeAll = closeAll;

  /* focus trap for open dialog */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (open.pop) { closePop(); return; }
      if (open.modal) { closeModal(); return; }
      if (open.palette) { closePalette(); return; }
      if (open.drawer) { closeDrawer(); return; }
      if (open.menu) { closeMenu(); return; }
      return;
    }
    var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) { e.preventDefault(); open.palette ? closePalette() : openPalette(); return; }
    if (e.key === '/' && !typing && !anyOpen()) { e.preventDefault(); openPalette(); return; }
    if (e.key === 'Tab') {
      var root = open.modal ? modal : open.palette ? pal : open.drawer ? document.getElementById('drawer-' + open.drawer) : open.menu ? menu : null;
      if (!root) return;
      var fs = focusables(root); if (!fs.length) return;
      var first = fs[0], last = fs[fs.length - 1];
      if (e.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !root.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    }
  });
  document.addEventListener('pointerdown', function (e) { if (open.pop && !pop.contains(e.target) && !e.target.closest('[data-act="adder"]')) closePop(); });

  /* ---------------- actions ---------------- */
  function qtyOf(btn) { var s = btn.closest('[data-scope]') || btn.closest('.orow, .lvar, .pop, .composer'); var i = s && s.querySelector('[data-qty] input'); return i ? Math.max(1, parseInt(i.value, 10) || 1) : 1; }
  A.blAdd = function (item) {
    var r = G.bidList.add(item);
    if (r.ok) { var it = r.item; G.toast('Bid List · ' + it.compound + ' ' + it.size + ' × ' + it.qty + ' · ' + F.plural(G.bidList.count(), 'item')); A.live('Added to Bid List.'); }
    else G.toast(r.error || 'Couldn’t add that', 'error');
    return r;
  };
  /* the checkout choice "send it out to bid": the whole cart goes to every vendor who stocks all of it (Grey.bids.fromCart).
     On success the cart empties and the new bid room opens; on failure the cart stays and the blocking items are named. */
  A.cartToBid = function (o) {
    o = o || {};
    if (!G.cart.items().length) return { ok: false, error: 'Your cart is empty.' };
    var res = G.bids.fromCart();
    if (!res.ok) {
      var bl = (res.blocking || []).slice().sort(function (a, b) { return a.carriedBy - b.carriedBy; });
      if (!o.quiet) G.toast(bl.length ? 'No single vendor stocks all of it (' + bl.slice(0, 2).map(function (b) { return b.item.compound + ' ' + b.item.size + ': ' + b.carriedBy + ' carry it'; }).join(' · ') + '). Your cart is unchanged.' : (res.error || 'Couldn’t send that out'), 'error');
      return res;
    }
    closeAll(true);
    G.toast('Sent out to bid · ' + F.plural(res.request.matched.length, 'vendor') + ' have 24 hours to beat your prices');
    A.go('bid', { id: res.request.id });
    return res;
  };
  A.ask = function (q, inline) {
    q = String(q || '').trim(); if (!q) return;
    G.emit('luca:ask', { question: q, source: 'page-a' });
    var hasLuca = window.Luca && typeof window.Luca.ask === 'function';
    if (hasLuca) { if (inline) inline.hidden = true; return; }
    var ans = A.quickAnswer(q);
    if (inline) { inline.hidden = false; inline.innerHTML = '<span class="micro" style="color:#8BE0AA">Quick answer from live listings</span><p style="margin-top:8px">' + ans + '</p>'; return; }
    openModal('<div class="cert"><span class="eyebrow"><span class="orb" style="width:22px;height:22px;box-shadow:none"></span>Luca · quick answer</span><h2 class="d-s" style="margin-top:16px;padding-right:44px">' + esc(q) + '</h2><p style="margin-top:16px;font-size:16px;line-height:1.6">' + ans + '</p><p class="cert__note">Answered from the listings, COAs and vendor data on this page. For laboratory research use only.</p></div>', 'Luca quick answer');
  };

  document.addEventListener('click', function (e) {
    var ask = e.target.closest('[data-luca-ask]');
    if (ask) { if (ask.tagName === 'A') e.preventDefault(); A.ask(ask.getAttribute('data-luca-ask')); return; }
    var a = e.target.closest('[data-act]'); if (!a) return;
    var act = a.getAttribute('data-act');
    switch (act) {
      case 'qty-inc': case 'qty-dec': {
        var box = a.closest('[data-qty]'), inp = box && box.querySelector('input'); if (!inp) return;
        var v = Math.max(+inp.min || 1, Math.min(9999, (parseInt(inp.value, 10) || 1) + (act === 'qty-inc' ? 1 : -1)));
        inp.value = v; inp.dispatchEvent(new Event('change', { bubbles: true })); return;
      }
      case 'bl-add': { var l = G.listing(a.dataset.listing); if (l) A.blAdd({ compound: l.compound, size: l.size, qty: qtyOf(a) }); return; }
      case 'bl-quick': A.blAdd({ compound: a.dataset.compound, size: '10mg', qty: 10 }); return;
      case 'cart-add': {
        var r = G.cart.add(a.dataset.listing, qtyOf(a)), li = G.listing(a.dataset.listing);
        if (r.ok) G.toast('Cart · ' + li.compound + ' ' + li.size + ' from ' + li.vendor); else G.toast(r.error, 'error'); return;
      }
      case 'bl-remove': G.bidList.remove(a.dataset.compound, a.dataset.size); return;
      case 'bl-clear': G.bidList.clear(); G.toast('Bid List cleared'); return;
      case 'bl-send': {
        var max = +a.dataset.max || 0, pre = G.bidList.match(), res = G.bids.create(null, max ? { max: max } : {});
        if (!res.ok) { G.toast(res.error, 'error'); return; }
        var skipped = pre.belowFloor && pre.belowFloor < pre.vendors.length ? pre.belowFloor : 0;
        closeAll(true); G.toast('Sent out to bid · ' + F.plural(res.request.matched.length, 'vendor') + ' have 24 hours to answer' + (skipped ? ' · skipped ' + F.plural(skipped, 'vendor') + ' under Grey Score ' + F.score(G.SCORE_FLOOR) : '')); A.go('bid', { id: res.request.id }); return;
      }
      case 'cart-remove': G.cart.remove(a.dataset.listing); return;
      case 'cart-clear': G.cart.clear(); return;
      case 'cart-to-bid': A.cartToBid(); return;
      case 'open-bidlist': e.preventDefault(); openDrawer('bidlist'); return;
      case 'open-cart': e.preventDefault(); openDrawer('cart'); return;
      case 'close-all': closeAll(); return;
      case 'close-after': setTimeout(function () { closeAll(true); }, 0); return;
      case 'menu-open': if (open.menu) closeMenu(); else openMenu(); return;   // a second press closes it (aria-expanded follows)
      case 'search-open': openPalette(); return;
      case 'skip': e.preventDefault(); view.focus(); view.scrollIntoView(); return;
      case 'scroll': { e.preventDefault(); var t = document.getElementById(a.dataset.to); if (t) t.scrollIntoView({ behavior: A.reduced ? 'auto' : 'smooth', block: 'start' }); return; }
      case 'bd-toggle': { var card = a.closest('.vcard'); if (card) { card.classList.toggle('show-bd'); a.textContent = card.classList.contains('show-bd') ? 'Hide' : 'Score'; } return; }
      case 'lsize': {
        var lc = a.closest('.lcard'); lc.querySelectorAll('[data-act="lsize"]').forEach(function (b) { b.setAttribute('aria-pressed', b === a); });
        lc.querySelectorAll('.lvar').forEach(function (vv) { vv.hidden = vv.dataset.size !== a.dataset.size; }); return;
      }
      case 'adder': e.preventDefault(); if (open.pop && popFor === a) closePop(); else openPop(a, a.dataset.compound); return;
      case 'pop-size': pop.querySelectorAll('[data-act="pop-size"]').forEach(function (b) { b.setAttribute('aria-pressed', b === a); }); pop.dataset.size = a.dataset.size; return;
      case 'pop-add': { var rr = A.blAdd({ compound: a.dataset.compound, size: pop.dataset.size, qty: qtyOf(a) }); if (rr.ok) closePop(); return; }
      case 'coa-open': {
        var c = G.data.coas.filter(function (x) { return x.batch === a.dataset.batch; })[0];
        if (c) openModal(A.certificate(c), 'Lab report ' + c.compound + ' ' + c.batch); return;
      }
      case 'request-coa': { var v = G.vendor(a.dataset.vendor), tk = G.tickets.create({ topic: 'COA request', summary: 'Buyer requested a fresh COA from ' + v.name, vendor: v.slug, priority: 'normal' }); G.toast('COA request sent to ' + v.name + ' (demo) · ticket ' + tk.id); return; }
      case 'contact': { var v2 = G.vendor(a.dataset.vendor), tk2 = G.tickets.create({ topic: 'Contact vendor', summary: 'Buyer asked to contact ' + v2.name, vendor: v2.slug }); G.toast('Message request logged for ' + v2.name + ' (demo) · ' + tk2.id); return; }
      case 'bid-accept': { var ra = G.bids.accept(a.dataset.bid); if (ra.ok) G.toast('Accepted · ' + ra.bid.vendorName + ' · ' + F.usd(ra.bid.total) + ' · order ' + ra.request.order.id); else G.toast(ra.error, 'error'); return; }
      case 'bid-decline': { var b = null; G.bids.all().forEach(function (rq) { rq.bids.forEach(function (x) { if (x.id === a.dataset.bid) b = x; }); }); var rd = G.bids.decline(a.dataset.bid); if (rd.ok && b) G.toast(b.revised ? 'Declined ' + b.vendorName + '’s better offer.' : 'Declined. We asked ' + b.vendorName + ' for a better offer.'); return; }
    }
  });
  document.addEventListener('change', function (e) {
    var q = e.target.closest('[data-qty]'); if (!q) return;
    var v = Math.max(1, Math.min(9999, parseInt(e.target.value, 10) || 1)); e.target.value = v;
    if (q.dataset.blCompound) G.bidList.setQty(q.dataset.blCompound, q.dataset.blSize, v);
    if (q.dataset.cart) G.cart.setQty(q.dataset.cart, v);
  });
  document.addEventListener('submit', function (e) {
    if (e.target.matches('[data-form="news"]')) { e.preventDefault(); G.toast('Demo only: nothing was sent or stored.'); e.target.reset(); }
  });
  document.querySelectorAll('#menu nav a, .menu__cta a').forEach(function (a) { a.addEventListener('click', function () { closeMenu(true); }); });
  palList.addEventListener('click', function (e) { if (e.target.closest('a')) closePalette(true); });

  /* ---------------- Grey events ---------------- */
  G.on('*', function (evt, payload) {
    if (evt === 'bidlist:change' || evt === 'cart:change') { counts(); if (open.drawer) drawDrawer(); }
    if (ctrl && ctrl.on && ctrl.on[evt]) { try { ctrl.on[evt](payload); } catch (e) { console.error(e); } }
  });

  /* halfstar gradient for ratings */
  var defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  defs.setAttribute('width', '0'); defs.setAttribute('height', '0'); defs.setAttribute('aria-hidden', 'true'); defs.style.position = 'absolute';
  defs.innerHTML = '<defs><linearGradient id="halfstar"><stop offset=".5" stop-color="#D9A01E"/><stop offset=".5" stop-color="#D9A01E" stop-opacity="0"/></linearGradient></defs>';
  document.body.appendChild(defs);

  /* C1: toasts (created by the core) are no-go zones for Luca while they show */
  if (window.MutationObserver) {
    new MutationObserver(function (ms) {
      var hit = false;
      ms.forEach(function (m) {
        Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && n.classList.contains('grey-toast')) { n.setAttribute('data-luca-avoid', ''); hit = true; } });
        Array.prototype.forEach.call(m.removedNodes, function (n) { if (n.nodeType === 1 && n.classList && n.classList.contains('grey-toast')) hit = true; });
      });
      if (hit) A.layout();
    }).observe(document.body, { childList: true });
  }

  window.addEventListener('hashchange', render);
  counts();
  render();
})();

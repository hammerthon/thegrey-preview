/* Obsidian views, part 2: vendors (dossier directory), vendor (dossier with score radar), coas (lab report library
   + certificate dialog) and intelligence (signals, heat map, rankings, rising compounds). */
(function () {
  'use strict';
  var OB = window.OB, G = window.Grey, F = G.fmt, esc = F.esc, href = OB.href, I = OB.icon;

  /* ---------- modal (native <dialog>) ----------
     Every route change closes open dialogs through OB.closeModals() (called by the router for GreyPage.go, links,
     back/forward and Luca alike); those closes skip the focus hand-back, because the old page is gone. */
  OB.modal = function (html, o) {
    o = o || {};
    var d = document.createElement('dialog'); d.className = 'ob-modal' + (o.cls ? ' ' + o.cls : '');
    d.setAttribute('aria-label', o.label || 'Details'); d.setAttribute('data-luca-avoid', '');
    d.innerHTML = '<div class="ob-modal__in">' + html + '<button type="button" class="ob-modal__x" data-close aria-label="Close">' + I.close + '</button></div>';
    document.body.appendChild(d);
    var opener = document.activeElement;
    d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-close]') || e.target.closest('a[href]')) d.close(); });
    d.addEventListener('close', function () { d.remove(); OB.layout(); if (!d.__routeClose && opener && document.contains(opener)) try { opener.focus(); } catch (e) { /* ignore */ } });
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    OB.layout();
    return d;
  };
  OB.closeModals = function () {
    Array.prototype.forEach.call(document.querySelectorAll('dialog.ob-modal'), function (d) {
      d.__routeClose = true;
      if (d.open) { try { d.close(); } catch (e) { d.remove(); } } else d.remove();
    });
  };
  OB.coaModal = function (batch) {
    var x = G.data.coas.filter(function (c) { return c.batch === batch; })[0]; if (!x) return;
    var v = G.vendor(x.vendor), c = G.compound(x.compound), r = OB.seeded(x.batch);
    var tested = new Date(2026, 5 + Math.floor(r() * 6), 1 + Math.floor(r() * 27));
    var html = '<div class="ob-cert"><div class="ob-cert__hd"><p class="ob-eyebrow">Certificate of analysis · summary</p><h2 class="ob-h3">' + esc(x.compound) + '</h2><p class="ob-cert__b ob-num">Lot ' + esc(x.batch) + '</p></div>' +
      '<div class="ob-cert__purity"><span class="ob-num">' + F.pct(x.purity) + '</span><small>purity by HPLC</small><span class="ob-st ' + (x.status === 'Verified' ? 'is-ok' : 'is-pend') + '">' + esc(x.status) + '</span></div>' +
      '<dl class="ob-cert__dl"><div><dt>Vendor</dt><dd><a href="' + (v ? href('vendor', { slug: v.slug }) : '#') + '" data-close>' + esc(x.vendor) + '</a></dd></div><div><dt>Testing lab</dt><dd>' + esc(x.lab) + '</dd></div>' +
      '<div><dt>Tested</dt><dd class="ob-num">' + tested.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) + ' <small>(illustrative)</small></dd></div><div><dt>Status</dt><dd>' + (x.status === 'Verified' ? 'Checked against the lab\u2019s record' : 'Awaiting confirmation from the lab') + '</dd></div></dl>' +
      '<p class="ob-fine">Demo COA from The Grey\u2019s staging dataset: the lab name comes from staging, the result is demo data. In production the lab\u2019s original PDF loads here from the vendor API. Each COA covers one lot. For laboratory research use only.</p>' +
      '<div class="ob-cert__ft">' + (c ? '<a class="ob-btn ob-btn--line" href="' + href('compound', { slug: c.slug }) + '" data-close>' + esc(c.name) + ' order book</a>' : '') + (v ? '<a class="ob-btn ob-btn--gold" href="' + href('vendor', { slug: v.slug }) + '" data-close>Open dossier</a>' : '') + '</div></div>';
    OB.modal(html, { label: 'Lab report ' + x.batch, cls: 'ob-modal--cert' });
  };
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-coa]'); if (b) { e.preventDefault(); OB.coaModal(b.getAttribute('data-coa')); } });

  /* ======================= VENDORS ======================= */
  OB.views.vendors = function (p, ctx) {
    var all = G.vendors(), regions = {};
    all.forEach(function (v) { regions[v.region] = (regions[v.region] || 0) + 1; });
    var st = { q: p.q || '', region: p.region || '', min: p.minScore ? +p.minScore : 0, ww: p.worldwide === '1' || p.worldwide === 'true' || p.worldwide === true, sort: p.sort || 'score', view: p.view || 'grid' };
    if (['score', 'price', 'purity', 'name', 'ship'].indexOf(st.sort) < 0) st.sort = 'score';
    var html = OB.pageHead({ eyebrow: 'Vendor dossiers', title: 'Forty-four vendors. <em>Every file open.</em>',
      lede: 'Each dossier carries a Grey Score from six weighted dimensions, the vendor\u2019s lab reports and every live offer. Demo vendors are not real.' }) +
      '<section class="ob-wrap ob-pad-b">' +
      '<div class="ob-tools ob-tools--v">' +
        '<div class="ob-field ob-field--search">' + I.search + '<label class="ob-sr" for="ob-vq">Search vendors</label><input id="ob-vq" type="search" placeholder="Vendor name or country" value="' + esc(st.q) + '"></div>' +
        '<label class="ob-sel"><span class="ob-sel__k">Region</span><select data-f="region"><option value="">All regions</option>' + Object.keys(regions).sort().map(function (r) { return '<option value="' + esc(r) + '"' + (st.region === r ? ' selected' : '') + '>' + esc(r) + ' (' + regions[r] + ')</option>'; }).join('') + '</select></label>' +
        '<label class="ob-sel"><span class="ob-sel__k">Grey Score</span><select data-f="min">' + [[0, 'Any'], [5, '5.0+'], [6, '6.0+'], [6.5, '6.5+ Strong']].map(function (o) { return '<option value="' + o[0] + '"' + (st.min === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
        '<label class="ob-sel"><span class="ob-sel__k">Sort</span><select data-f="sort">' + [['score', 'Grey Score'], ['price', 'Lowest $/mg'], ['purity', 'Avg purity'], ['ship', 'Fastest shipping'], ['name', 'Name']].map(function (o) { return '<option value="' + o[0] + '"' + (st.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
        '<label class="ob-tog"><input type="checkbox" data-f="ww"' + (st.ww ? ' checked' : '') + '><span></span>Ships worldwide</label>' +
        '<div class="ob-viewtog" role="group" aria-label="View"><button type="button" data-view="grid" aria-pressed="' + (st.view === 'grid') + '">Dossiers</button><button type="button" data-view="list" aria-pressed="' + (st.view === 'list') + '">Ledger</button></div>' +
      '</div>' +
      '<p class="ob-count-line" aria-live="polite"></p>' +
      '<div class="ob-vres"></div></section>';
    return {
      title: 'Vendor dossiers', html: html,
      mount: function (root) {
        var res = root.querySelector('.ob-vres'), cnt = root.querySelector('.ob-count-line');
        function draw(first) {
          var ql = st.q.trim().toLowerCase();
          var list = OB.ranked(st.sort === 'ship' ? 'score' : st.sort).filter(function (v) {
            if (st.region && v.region !== st.region) return false;
            if (st.min && v.grey_score < st.min) return false;
            if (st.ww && !v.ships_worldwide) return false;
            if (ql && (v.name + ' ' + v.region).toLowerCase().indexOf(ql) < 0) return false;
            return true;
          });
          if (st.sort === 'ship') list.sort(function (a, b) { return a.ship_days[0] - b.ship_days[0] || a.ship_days[1] - b.ship_days[1] || b.grey_score - a.grey_score; });
          cnt.innerHTML = '<b class="ob-num">' + list.length + '</b> of ' + all.length + ' vendors' + (st.region || st.min || st.ww || ql ? ' · <button type="button" class="ob-link" data-reset>Clear filters</button>' : '');
          if (!list.length) res.innerHTML = '<div class="ob-empty"><div class="ob-empty__art" aria-hidden="true">' + I.search + '</div><p class="ob-empty__t">No vendor fits all of that.</p><p>Widen the region or lower the score floor. Or ask Luca who ships where.</p><button type="button" class="ob-btn ob-btn--line" data-reset>Clear filters</button></div>';
          else if (st.view === 'list') res.innerHTML = ledger(list);
          else res.innerHTML = '<div class="ob-dgrid">' + list.map(function (v, i) { return OB.dossierCard(v, i); }).join('') + '</div>';
          OB.reveal(res);
          if (!first) OB.setQuery({ q: st.q, region: st.region, minScore: st.min || '', worldwide: st.ww ? '1' : '', sort: st.sort !== 'score' ? st.sort : '', view: st.view !== 'grid' ? st.view : '' });
        }
        function ledger(list) {
          return '<div class="ob-board-wrap"><table class="ob-board ob-vled"><caption class="ob-sr">Vendors</caption><thead><tr><th scope="col">Nº</th><th scope="col">Vendor</th><th scope="col">Grey Score</th><th scope="col">From</th><th scope="col">Avg purity</th><th scope="col">Lab reports</th><th scope="col">Ships</th><th scope="col">Accepts</th></tr></thead><tbody>' +
            list.map(function (v) {
              return '<tr class="ob-brow" data-luca="vendor:' + esc(v.slug) + '" data-row-href="' + href('vendor', { slug: v.slug }) + '"><td class="ob-num">' + String(OB.rankOf(v)).padStart(2, '0') + '</td>' +
                '<th scope="row"><a class="ob-vlink" href="' + href('vendor', { slug: v.slug }) + '">' + OB.mono(v) + '<span><b>' + esc(v.name) + '</b><small>' + esc(v.region) + (v.ships_worldwide ? ' · worldwide' : '') + '</small></span></a></th>' +
                '<td>' + OB.scoreChip(v.grey_score) + '</td><td class="ob-num">' + F.mg(v.min_price_mg) + '</td><td class="ob-num">' + (v.avg_purity ? F.pct(v.avg_purity, 2) : '—') + '</td>' +
                '<td class="ob-num">' + v.coa_verified + ' / ' + v.coa_count + '</td><td class="ob-num">' + v.ship_days[0] + '–' + v.ship_days[1] + 'd</td><td class="ob-pay">' + OB.payList(v).map(function (x) { return '<span>' + esc(x.replace(/\s*\(.*\)/, '')) + '</span>'; }).join('') + '</td></tr>';
            }).join('') + '</tbody></table></div>';
        }
        draw(true);
        OB.rowNav(root, ctx);
        var q = root.querySelector('#ob-vq');
        ctx.listen(q, 'input', function () { st.q = q.value; draw(); });
        ctx.listen(root, 'change', function (e) {
          var f = e.target.getAttribute('data-f'); if (!f) return;
          if (f === 'region') st.region = e.target.value; else if (f === 'min') st.min = +e.target.value; else if (f === 'sort') st.sort = e.target.value; else if (f === 'ww') st.ww = e.target.checked;
          draw();
        });
        ctx.listen(root, 'click', function (e) {
          var vb = e.target.closest('[data-view]');
          if (vb) { st.view = vb.getAttribute('data-view'); root.querySelectorAll('[data-view]').forEach(function (b) { b.setAttribute('aria-pressed', b === vb); }); draw(); return; }
          if (e.target.closest('[data-reset]')) {
            st = { q: '', region: '', min: 0, ww: false, sort: st.sort, view: st.view }; q.value = '';
            root.querySelector('[data-f=region]').value = ''; root.querySelector('[data-f=min]').value = '0'; root.querySelector('[data-f=ww]').checked = false; draw();
          }
        });
      }
    };
  };

  /* ======================= VENDOR (dossier) ======================= */
  OB.views.vendor = function (p, ctx) {
    var v = G.vendor(p.slug);
    if (!v) return { title: 'Not found', html: OB.pageHead({ eyebrow: 'Vendor dossiers', title: 'No dossier by that name.', lede: '<a href="' + href('vendors') + '">Back to all vendors</a>.' }) };
    var dims = OB.dims(v), coas = G.coas({ vendor: v.slug, sort: 'purity' }), ls = v.listings.slice().sort(function (a, b) { return a.compound.localeCompare(b.compound) || a.mg - b.mg; });
    var bestAsks = ls.filter(function (l) { var c = G.compound(l.compound); return c && l.in_stock && Math.abs(l.price_mg - c.min_price_mg) < 0.005; }).length;
    var total = G.vendors().length;
    var html =
      '<article class="ob-dos">' +
      '<header class="ob-wrap ob-dos__hd">' +
        '<nav class="ob-crumbs" aria-label="Breadcrumb"><a href="' + href('vendors') + '">Vendors</a><i aria-hidden="true">/</i><span aria-current="page">' + esc(v.name) + '</span></nav>' +
        '<div class="ob-dos__top"><div class="ob-dos__id">' +
          '<p class="ob-eyebrow">Dossier Nº ' + String(OB.rankOf(v)).padStart(2, '0') + ' · rank ' + OB.rankOf(v) + ' of ' + total + ' by Grey Score</p>' +
          '<h1 class="ob-h1" data-luca="vendor:' + esc(v.slug) + '">' + esc(v.name) + '</h1>' +
          '<p class="ob-lede">' + esc(v.tagline) + '.</p>' +
          '<ul class="ob-dos__tags"><li>' + I.globe + esc(v.region) + '</li><li>Member since ' + esc(v.member_since) + '</li><li>' + (v.ships_worldwide ? 'Ships worldwide' : 'Ships within ' + esc(v.ships_to || v.region)) + '</li>' + (v.badge ? '<li class="is-gold">' + esc(v.badge.label) + (v.badge.title ? ' · ' + esc(v.badge.title) : '') + '</li>' : '') + '</ul>' +
          '<div class="ob-dos__cta"><a class="ob-btn ob-btn--gold" href="#offers">See ' + ls.length + ' offers ' + I.arrow + '</a><button type="button" class="ob-btn ob-btn--line" data-luca-ask="Is ' + esc(v.name) + ' legit? Summarise their testing.">' + I.spark + ' Ask Luca about this vendor</button></div>' +
        '</div>' +
        '<div class="ob-dos__score" data-luca="score:' + esc(v.slug) + '" data-luca-figure="score">' +
          '<div class="ob-dos__g"><p class="ob-k">Grey Score</p><p class="ob-dos__gv"><span class="ob-num" data-count-to="' + v.grey_score + '" data-dp="1">' + F.score(v.grey_score) + '</span><small>/10</small></p>' +
            '<p class="ob-dos__band">' + OB.scoreChip(v.grey_score) + '</p>' + OB.meter(v.grey_score) + '</div>' +
          OB.viz.radar(dims, { size: 300, labels: true, short: true, values: true, title: v.name + ' score breakdown (illustrative): ' + dims.map(function (d) { return d.label + ' ' + d.value; }).join(', ') }) +
        '</div></div>' +
      '</header>' +
      '<section class="ob-wrap ob-dos__body">' +
        '<div class="ob-panel ob-dims rv"><div class="ob-panel__hd"><h2 class="ob-h4">How the score is built</h2><p class="ob-fine">Six weighted dimensions · breakdown illustrative</p></div><ul>' +
          dims.map(function (d) { return '<li><span class="dm-l">' + esc(d.label) + '<small>' + Math.round(d.weight * 100) + '% weight</small></span><span class="dm-b"><i style="--w:' + (d.value * 10).toFixed(1) + '%"></i></span><span class="dm-v ob-num">' + d.value.toFixed(1) + '</span></li>'; }).join('') +
        '</ul></div>' +
        '<div class="ob-panel ob-facts rv"><div class="ob-panel__hd"><h2 class="ob-h4">The file</h2><p class="ob-fine">Ratings, response and on-time figures are illustrative</p></div><dl>' +
          fact('Average shipping', esc(v.avg_shipping)) + fact('Responds in', '~' + v.response_hours + ' h') + fact('On time', v.on_time_pct + '%') +
          fact('Buyer rating', '★ ' + v.rating.toFixed(1) + ' <small>' + v.rating_count + ' ratings</small>', ' data-luca="ratings:' + esc(v.slug) + '"') + fact('Orders, 90 days', v.orders_90d) +
          fact('Lab reports', v.coa_verified + ' verified' + (v.coa_pending ? ' · ' + v.coa_pending + ' pending' : '')) + fact('Average purity', v.avg_purity ? F.pct(v.avg_purity, 2) : '—') +
          fact('Testing labs', '<span class="ob-wrapt">' + v.labs.map(esc).join(', ') + '</span>') + fact('Accepts', '<span class="ob-pay">' + OB.payList(v).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</span>') +
        '</dl></div>' +
      '</section>' +
      '<section class="ob-wrap ob-sec2" id="offers" aria-labelledby="h-offers">' +
        '<header class="ob-book__hd"><div><p class="ob-eyebrow">Offers</p><h2 class="ob-h3" id="h-offers">' + ls.length + ' live offers' + (bestAsks ? ' · <em>' + bestAsks + ' best on the exchange</em>' : '') + '</h2></div><div class="ob-fitbox" data-fit></div></header>' +
        '<div class="ob-book ob-book--v' + (ls.length > 8 ? ' is-clip' : '') + '" role="table" aria-label="Offers from ' + esc(v.name) + '"><div class="ob-book__h" role="row"><span role="columnheader">Compound</span><span role="columnheader">Size</span><span role="columnheader">Ask /mg</span><span role="columnheader">Per vial · MOQ</span><span role="columnheader">Lab report</span><span role="columnheader">Stock</span><span role="columnheader"><span class="ob-sr">Actions</span></span></div><div class="ob-book__b" role="rowgroup">' +
        ls.map(function (l, i) {
          var c = G.compound(l.compound), coa = G.bestCoa(l), best = c && Math.abs(l.price_mg - c.min_price_mg) < 0.005 && l.in_stock;
          return '<div class="ob-lv rv' + (l.in_stock ? '' : ' is-out') + '" role="row" style="--d:' + Math.min(i, 14) * 22 + 'ms" data-luca="listing:' + esc(l.id) + '" data-listing="' + esc(l.id) + '">' +
            '<span class="lv-v" role="cell"><a href="' + href('compound', { slug: l.compound_slug }) + '" data-luca="compound:' + esc(l.compound_slug) + '"><span class="ob-sym">' + esc(OB.sym(c)) + '</span> ' + esc(l.compound) + '</a>' + (best ? '<span class="lv-tags"><span class="ob-tag ob-tag--gold">Best ask</span></span>' : '') + '</span>' +
            '<span class="lv-z ob-num" role="cell">' + esc(l.size) + '</span>' +
            '<span class="lv-p" role="cell"><b class="ob-num">' + F.usd(l.price_mg) + '</b><small class="ob-num">' + (c ? 'best ' + F.usd(c.min_price_mg) : '') + '</small></span>' +
            '<span class="lv-u" role="cell"><span class="ob-num"><i class="lv-zm">' + esc(l.size) + ' · </i>' + F.usd(l.price_vial) + '</span><small>MOQ ' + l.moq_n + (l.moq_n === 1 ? ' vial' : ' vials') + '</small></span>' +
            '<span class="lv-c" role="cell">' + (coa ? '<button type="button" class="ob-coa-i ' + (coa.status === 'Verified' ? 'is-ok' : 'is-pend') + '" data-coa="' + esc(coa.batch) + '"><b class="ob-num">' + F.pct(coa.purity) + '</b> ' + esc(coa.lab) + '<small>' + esc(coa.status) + (l.coa ? ' · ' + esc(l.coa) : '') + '</small></button>' : (l.coa ? '<span class="ob-coa-i is-dated"><b>COA</b> dated ' + esc(l.coa) + '<small>' + (l.under_review ? 'Under review' : 'Summary on request') + '</small></span>' : '<span class="ob-coa-i is-none">No lab report<small>Untested lot</small></span>')) + '</span>' +
            '<span class="lv-sh" role="cell">' + (l.in_stock ? '<span class="ob-st is-ok">In stock</span>' : '<span class="ob-st">Out</span>') + '<small class="ob-num">' + esc(l.ship) + '</small></span>' +
            '<span class="lv-a" role="cell">' + (l.in_stock ? OB.qtyHTML(Math.max(1, l.moq_n || 1), 'Vials of ' + l.compound + ' ' + l.size) +
              '<button type="button" class="ob-btn ob-btn--sm ob-btn--line" data-act="lbid" aria-label="Add to Bid List: ' + esc(l.compound + ' ' + l.size) + '">' + I.gavel + '<span>Bid</span></button>' +
              '<button type="button" class="ob-btn ob-btn--sm ob-btn--gold" data-act="lcart" aria-label="Add to cart: ' + esc(l.compound + ' ' + l.size) + '">' + I.bag + '<span>Buy</span></button>' : '<span class="ob-fine">Restock pending</span>') + '</span></div>';
        }).join('') + '</div></div>' +
        (ls.length > 8 ? '<div class="ob-book__more"><button type="button" class="ob-btn ob-btn--line" data-book-all>Show all ' + ls.length + ' offers</button></div>' : '') +
      '</section>' +
      '<section class="ob-wrap ob-sec2 ob-pad-b" aria-labelledby="h-vcoa" data-luca="coas:' + esc(v.slug) + '"><header class="ob-book__hd"><div><p class="ob-eyebrow">Lab reports</p><h2 class="ob-h3" id="h-vcoa">' + F.plural(coas.length, 'report') + ' from ' + v.labs.length + ' labs.</h2><p class="ob-fine ob-book__sub">' + OB.COA_DEMO + '</p></div><a class="ob-link ob-link--arrow" href="' + href('coas', { vendor: v.slug }) + '">All in the library ' + I.arrow + '</a></header>' +
        (coas.length ? '<div class="ob-coagrid">' + coas.slice(0, 8).map(OB.coaCard).join('') + '</div>' : '<p class="ob-fine">No reports on file yet.</p>') +
      '</section></article>';
    function fact(k, val, attrs) { return '<div' + (attrs || '') + '><dt>' + k + '</dt><dd>' + val + '</dd></div>'; }
    return {
      title: v.name, html: html,
      mount: function (root) {
        OB.countUp(root.querySelector('.ob-dos__g'));
        var fit = root.querySelector('[data-fit]');
        function drawFit() {
          var items = G.bidList.items();
          if (!items.length) { fit.innerHTML = ''; return; }
          var have = items.filter(function (it) { return v.listings.some(function (l) { return l.compound === it.compound && l.size.toLowerCase() === it.size.toLowerCase() && l.in_stock; }); }).length;
          fit.innerHTML = have === items.length
            ? '<p>Can fill your whole Bid List (' + F.plural(items.length, 'line') + ').</p><button type="button" class="ob-btn ob-btn--sm ob-btn--gold" data-send-one>Send it to ' + esc(v.name.split(' ')[0]) + ' only</button>'
            : '<p>Stocks ' + have + ' of your ' + F.plural(items.length, 'Bid List line') + '.</p>';
        }
        drawFit(); ctx.on('bidlist:change', drawFit);
        ctx.listen(fit, 'click', function (e) { if (e.target.closest('[data-send-one]')) OB.sendBid({ vendors: [v.slug], max: 1 }); });
        var more = root.querySelector('[data-book-all]');
        if (more) ctx.listen(more, 'click', function () { OB.unfoldBook(root.querySelector('.ob-book')); });
        var a = root.querySelector('a[href="#offers"]');
        ctx.listen(a, 'click', function (e) { e.preventDefault(); var t = root.querySelector('#offers'); t.scrollIntoView({ behavior: OB.reduced() ? 'auto' : 'smooth', block: 'start' }); });
      }
    };
  };

  /* ======================= COAS ======================= */
  OB.views.coas = function (p, ctx) {
    var all = G.data.coas, labs = {}, comps = G.compounds();
    all.forEach(function (c) { labs[c.lab] = (labs[c.lab] || 0) + 1; });
    var vend = p.vendor ? G.vendor(p.vendor) : null;
    var st = { compound: p.compound || '', lab: p.lab || '', status: p.status || '', min: p.minPurity ? +p.minPurity : 0, sort: p.sort || 'purity', vendor: vend ? vend.slug : '', n: 48 };
    var verified = all.filter(function (c) { return c.status === 'Verified'; }).length, avg = all.reduce(function (s, c) { return s + c.purity; }, 0) / all.length;
    var html = OB.pageHead({ eyebrow: 'COA library', title: 'Evidence first. <em>Every lot on file.</em>',
      lede: all.length + ' third-party lab reports from ' + Object.keys(labs).length + ' independent labs. Verified reports have been checked against the lab\u2019s own record. Each COA covers one lot.',
      extra: '<dl class="ob-kpis"><div><dt>Reports</dt><dd class="ob-num">' + all.length + '</dd></div><div><dt>Verified</dt><dd class="ob-num">' + verified + '</dd></div><div><dt>Pending</dt><dd class="ob-num">' + (all.length - verified) + '</dd></div><div><dt>Avg purity</dt><dd class="ob-num">' + avg.toFixed(2) + '%</dd></div></dl><p class="ob-fine ob-ph__note">' + OB.COA_DEMO + '</p>' }) +
      '<section class="ob-wrap ob-pad-b"><div class="ob-tools ob-tools--v">' +
        '<label class="ob-sel"><span class="ob-sel__k">Compound</span><select data-f="compound"><option value="">All compounds</option>' + comps.map(function (c) { return '<option value="' + esc(c.slug) + '"' + (st.compound === c.slug ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></label>' +
        '<label class="ob-sel"><span class="ob-sel__k">Lab</span><select data-f="lab"><option value="">All labs</option>' + Object.keys(labs).sort().map(function (l) { return '<option' + (st.lab === l ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></label>' +
        '<label class="ob-sel"><span class="ob-sel__k">Purity</span><select data-f="min">' + [[0, 'Any'], [98, '98%+'], [99, '99%+'], [99.5, '99.5%+']].map(function (o) { return '<option value="' + o[0] + '"' + (st.min === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
        '<fieldset class="ob-seg ob-seg--sm"><legend class="ob-sr">Status</legend>' + [['', 'All'], ['Verified', 'Verified'], ['Pending', 'Pending']].map(function (o) { return '<label><input type="radio" name="cst" value="' + o[0] + '"' + (st.status === o[0] ? ' checked' : '') + '><span>' + o[1] + '</span></label>'; }).join('') + '</fieldset>' +
        '<label class="ob-sel"><span class="ob-sel__k">Sort</span><select data-f="sort"><option value="purity">Highest purity</option><option value="purity-asc"' + (st.sort === 'purity-asc' ? ' selected' : '') + '>Lowest purity</option></select></label>' +
      '</div><p class="ob-count-line" aria-live="polite"></p><div class="ob-coalist"></div><div class="ob-more"></div></section>';
    return {
      title: 'COA library', html: html,
      mount: function (root) {
        var list = root.querySelector('.ob-coalist'), cnt = root.querySelector('.ob-count-line'), more = root.querySelector('.ob-more');
        function draw(first) {
          var r = G.coas({ compound: st.compound || null, lab: st.lab || null, status: st.status || null, minPurity: st.min || null, vendor: st.vendor || null, sort: st.sort });
          cnt.innerHTML = '<b class="ob-num">' + r.length + '</b> reports' + (st.vendor ? ' from <a href="' + href('vendor', { slug: st.vendor }) + '">' + esc(G.vendor(st.vendor).name) + '</a> <button type="button" class="ob-link" data-unvendor>Show all vendors</button>' : '');
          list.innerHTML = r.length ? '<div class="ob-coahd" aria-hidden="true"><span>Purity</span><span></span><span>Compound · vendor</span><span>Lot · lab</span><span>Status</span></div>' + r.slice(0, st.n).map(OB.coaCard).join('') :
            '<div class="ob-empty"><div class="ob-empty__art" aria-hidden="true">' + I.doc + '</div><p class="ob-empty__t">No report matches.</p><p>Try a lower purity floor or another lab.</p></div>';
          more.innerHTML = r.length > st.n ? '<button type="button" class="ob-btn ob-btn--line" data-more>Show ' + Math.min(48, r.length - st.n) + ' more</button>' : '';
          OB.reveal(list);
          if (!first) OB.setQuery({ compound: st.compound, lab: st.lab, status: st.status, minPurity: st.min || '', sort: st.sort !== 'purity' ? st.sort : '', vendor: st.vendor });
        }
        draw(true);
        ctx.listen(root, 'change', function (e) {
          var f = e.target.getAttribute('data-f');
          if (e.target.name === 'cst') st.status = e.target.value;
          else if (f === 'min') st.min = +e.target.value; else if (f) st[f] = e.target.value; else return;
          st.n = 48; draw();
        });
        ctx.listen(root, 'click', function (e) {
          if (e.target.closest('[data-more]')) { st.n += 48; draw(); }
          if (e.target.closest('[data-unvendor]')) { st.vendor = ''; draw(); }
        });
      }
    };
  };

  /* ======================= INTELLIGENCE ======================= */
  OB.views.intelligence = function (p, ctx) {
    var D = G.data, heat = D.heat.slice().sort(function (a, b) { return b.activity - a.activity; });
    var cats = OB.CATS.map(function (k) {
      var cs = G.compounds().filter(function (c) { return c.category === k; });
      var offers = cs.reduce(function (s, c) { return s + c.listing_count; }, 0), stock = cs.reduce(function (s, c) { return s + c.in_stock_count; }, 0);
      return { k: k, n: cs.length, offers: offers, stock: stock, avg: cs.reduce(function (s, c) { return s + c.avg_price_mg; }, 0) / (cs.length || 1) };
    });
    var maxOff = Math.max.apply(null, cats.map(function (c) { return c.offers; }));
    /* what Luca says when asked to explain each figure ("explain this"); built from the data so it never goes stale */
    var heatLabel = 'The buyer heat map, by country, over the last 30 days. ' + heat[0].country + ' leads, then ' + heat[1].country + ' and ' + heat[2].country + '. Brighter means busier; values are illustrative.';
    var rise0 = D.trends[0], rise1 = D.trends[1];
    var riseLabel = 'The fastest-rising compounds this month, by search and profile views. ' + rise0.compound + ' leads, up ' + rise0.trend + '%, then ' + rise1.compound + ', up ' + rise1.trend + '%. Lines are illustrative.';
    var supply = cats.slice().sort(function (a, b) { return b.offers - a.offers; });
    var supplyLabel = 'Supply depth by category: how many offers are listed and how many are in stock. ' + supply[0].k + ' is deepest, with ' + supply[0].stock + ' of ' + supply[0].offers + ' offers in stock.';
    var html = OB.pageHead({ eyebrow: 'Intelligence', title: 'The market, <em>read daily.</em>', lede: 'Signals from searches, vetting, shipping scans and fresh lab results; who ranks where; which compounds are rising; and where buyers are. Heat-map values are illustrative.' }) +
      '<section class="ob-wrap ob-sec2">' + OB.signalsHTML() + '</section>' +
      '<section class="ob-wrap ob-sec2" aria-labelledby="h-heat"><header class="ob-book__hd"><div><p class="ob-eyebrow">Buyer activity</p><h2 class="ob-h3" id="h-heat">Where the demand is.</h2></div><p class="ob-fine">Bid requests and searches by buyer country, last 30 days · illustrative</p></header>' +
        '<div class="ob-heat" data-luca="heatmap" data-luca-figure="heatmap" data-luca-label="' + esc(heatLabel) + '"><div class="ob-heat__map"><canvas aria-hidden="true"></canvas><div class="ob-heat__tip" aria-hidden="true"></div>' +
          '<span class="ob-heat__hot" data-luca-hot></span><span class="ob-heat__spot"></span>' +
          '<div class="ob-heat__leg"><span>Low</span><i></i><span>High</span></div></div>' +
          '<ol class="ob-heat__list" aria-label="Buyer activity by country">' + heat.map(function (h, i) {
            return '<li><button type="button" data-hi="' + D.heat.indexOf(h) + '"><span class="ob-num hl-r">' + String(i + 1).padStart(2, '0') + '</span><span class="hl-c">' + esc(h.country) + '</span><span class="hl-b"><i style="width:' + (h.activity * 100).toFixed(1) + '%"></i></span><span class="ob-num hl-v">' + Math.round(h.activity * 100) + '</span></button></li>';
          }).join('') + '</ol></div>' +
      '</section>' +
      '<section class="ob-wrap ob-sec2 ob-intel2">' +
        '<div class="ob-panel" data-luca="rankings" data-luca-figure="rankings" data-luca-label=""><div class="ob-panel__hd ob-panel__hd--row"><div><p class="ob-eyebrow">Vendor rankings</p><h2 class="ob-h3">Who leads.</h2></div>' +
          '<div class="ob-viewtog" role="group" aria-label="Rank by"><button type="button" data-rk="score" aria-pressed="true">Grey Score</button><button type="button" data-rk="price" aria-pressed="false">Price</button><button type="button" data-rk="purity" aria-pressed="false">Purity</button></div></div>' +
          '<ol class="ob-rank"></ol><a class="ob-link ob-link--arrow" href="' + href('vendors') + '">All dossiers ' + I.arrow + '</a></div>' +
        '<div class="ob-panel" data-luca="rising" data-luca-figure="rising" data-luca-label="' + esc(riseLabel) + '"><div class="ob-panel__hd"><p class="ob-eyebrow">Rising</p><h2 class="ob-h3">Fastest-rising interest.</h2><p class="ob-fine">Search and profile views, last 30 days · lines illustrative</p></div>' +
          '<ol class="ob-rise">' + D.trends.map(function (t, i) {
            var c = G.compound(t.compound), s = OB.cstats(c), r = OB.seeded('rise' + c.slug), ser = [];
            for (var k = 0; k < 24; k++) ser.push(40 + k * t.trend / 24 + (r() - 0.5) * 10);
            return '<li><a href="' + href('compound', { slug: c.slug }) + '" data-luca="compound:' + esc(c.slug) + '"' + (i === 0 ? ' data-luca-hot' : '') + '><span class="ob-num rs-r">0' + (i + 1) + '</span><span class="rs-n"><span class="ob-sym">' + esc(s.sym) + '</span><b>' + esc(c.name) + '</b><small>' + esc(c.category) + ' · best ' + F.mg(c.min_price_mg) + '</small></span>' +
              OB.viz.spark(ser, { w: 110, h: 34 }) + '<span class="ob-chg is-up rs-v">▲ ' + t.trend + '%</span></a></li>';
          }).join('') + '</ol>' +
          '<div class="ob-trend"><p class="ob-k">Trending searches</p>' + (D.trending_searches || []).map(function (n) { var c = G.compound(n); return c ? '<a class="ob-chip" href="' + href('compound', { slug: c.slug }) + '">' + esc(c.name) + '</a>' : ''; }).join('') + '</div></div>' +
      '</section>' +
      '<section class="ob-wrap ob-sec2 ob-pad-b" aria-labelledby="h-depth"><header class="ob-book__hd"><div><p class="ob-eyebrow">Depth by category</p><h2 class="ob-h3" id="h-depth">Where the supply is.</h2></div></header>' +
        '<div class="ob-depth" data-luca-figure="supply" data-luca-label="' + esc(supplyLabel) + '">' + cats.map(function (c) {
          return '<a class="ob-depth__r" href="' + href('compounds', { cat: c.k }) + '" data-cat="' + esc(c.k) + '"' + (c === supply[0] ? ' data-luca-hot' : '') + '><span class="dp-k">' + esc(c.k) + '<small>' + F.plural(c.n, 'instrument') + '</small></span><span class="dp-b"><i style="width:' + (c.offers / maxOff * 100).toFixed(1) + '%"></i><i class="dp-s" style="width:' + (c.stock / maxOff * 100).toFixed(1) + '%"></i></span><span class="dp-v ob-num">' + c.stock + '<small>/' + c.offers + ' in stock</small></span><span class="dp-a ob-num">' + F.mg(c.avg) + '<small>avg</small></span></a>';
        }).join('') + '</div></section>';
    return {
      title: 'Intelligence', html: html,
      mount: function (root) {
        OB.countUp(root.querySelector('.ob-sig'));
        var box = root.querySelector('.ob-heat__map'), tip = root.querySelector('.ob-heat__tip'), btns = root.querySelectorAll('[data-hi]');
        var hot = box.querySelector('.ob-heat__hot'), spot = box.querySelector('.ob-heat__spot'), topI = D.heat.indexOf(heat[0]), spotI = -1;
        /* the tooltip stays inside the map: clamped left/right, and flipped under the dot near the top edge (phones) */
        function showTip(i, x, y) {
          btns.forEach(function (b) { b.classList.toggle('is-on', +b.getAttribute('data-hi') === i); });
          if (i < 0) { tip.classList.remove('is-on'); return; }
          var h = D.heat[i], was = tip.classList.contains('is-on');
          tip.innerHTML = '<b>' + esc(h.country) + '</b><span>Activity <em class="ob-num">' + Math.round(h.activity * 100) + '</em></span><span>' + F.plural(h.vendors, 'vendor') + ' · ' + F.plural(h.bids_won, 'bid') + ' won</span>';
          var W = box.clientWidth, H = box.clientHeight, tw = tip.offsetWidth, th = tip.offsetHeight, gap = 14, m = 8;
          var below = y - gap - th < m, left = Math.max(m, Math.min(W - tw - m, x - tw / 2));
          var top = below ? Math.max(m, Math.min(H - th - m, y + gap)) : y - gap - th;
          if (!was) tip.style.transition = 'none';
          tip.style.left = Math.round(left) + 'px'; tip.style.top = Math.round(top) + 'px';
          tip.style.setProperty('--ax', Math.round(Math.max(12, Math.min(tw - 12, x - left))) + 'px');
          tip.classList.toggle('is-below', below);
          if (!was) { void tip.offsetWidth; tip.style.transition = ''; }
          tip.classList.add('is-on');
        }
        var map = OB.viz.heatmap(root.querySelector('.ob-heat canvas'), { heat: D.heat, keep: root.querySelector('.ob-heat__list'), onHover: showTip });
        ctx.cleanups.push(function () { map.destroy(); });
        function pin(el, i) { var f = map.at(i); el.style.left = (f.x * 100).toFixed(2) + '%'; el.style.top = (f.y * 100).toFixed(2) + '%'; }
        pin(hot, topI);
        function light(i) {   // the list and Luca's hover light a country; anything else puts Luca's spotlight away
          if (i !== spotI) { spotI = -1; spot.classList.remove('is-on'); }
          map.focus(i);
        }
        btns.forEach(function (b) {
          var i = +b.getAttribute('data-hi');
          ctx.listen(b, 'mouseenter', function () { light(i); });
          ctx.listen(b, 'focus', function () { light(i); });
          ctx.listen(b, 'click', function () {
            light(i);
            var r = box.getBoundingClientRect(), vh = window.innerHeight, seen = Math.min(r.bottom, vh) - Math.max(r.top, 64);
            if (seen < r.height * 0.5) box.scrollIntoView({ block: 'center', behavior: OB.viz.reduced() ? 'auto' : 'smooth' });   // phones: the map sits above the list
          });
        });
        ctx.listen(root.querySelector('.ob-heat__list'), 'mouseleave', function () { light(spotI); });
        /* Luca's hover lands on the hot spot (the top country): show its tooltip, and put it away when he moves on */
        var hotOn = false;
        ['pointerover', 'mouseover'].forEach(function (t) { ctx.listen(hot, t, function () { if (!hotOn) { hotOn = true; map.focus(topI); } }); });
        ['pointerleave', 'mouseleave'].forEach(function (t) { ctx.listen(hot, t, function () { if (hotOn) { hotOn = false; map.focus(spotI); } }); });
        function heatIndex(item) {
          if (typeof item === 'number' || /^\d+$/.test(String(item).trim())) { var n = +item; return n >= 1 && n <= heat.length ? D.heat.indexOf(heat[n - 1]) : -1; }
          var q = String(item).toLowerCase().replace(/^the\s+/, '').replace(/[^a-z ]/g, '').trim(), alias = { usa: 'us', america: 'us', 'united states of america': 'us', uk: 'gb', britain: 'gb', 'great britain': 'gb', england: 'gb', uae: 'ae', emirates: 'ae', dubai: 'ae', korea: 'kr', holland: 'nl' };
          q = alias[q] || q; if (!q) return -1;
          for (var k = 0; k < D.heat.length; k++) if (D.heat[k].code.toLowerCase() === q || D.heat[k].country.toLowerCase() === q) return k;
          for (k = 0; k < D.heat.length; k++) if (q.length > 2 && D.heat[k].country.toLowerCase().indexOf(q) === 0) return k;
          return -1;
        }
        /* GreyPage.spotlight('heatmap', 'US' | 'India' | 2 | null): light a country, show its tooltip, return the spot on the map */
        ctx.spot('heatmap', function (item) {
          if (item === false) { light(-1); return null; }
          var i = item == null ? topI : heatIndex(item); if (i < 0) return null;
          spotI = i; pin(spot, i); spot.classList.add('is-on'); map.focus(i);
          var h = D.heat[i]; OB.say(h.country + ': buyer activity ' + Math.round(h.activity * 100) + ' of 100, ' + F.plural(h.vendors, 'vendor') + ', ' + F.plural(h.bids_won, 'bid') + ' won.');
          return spot;
        });
        var rk = root.querySelector('.ob-rank'), rkPanel = root.querySelector('[data-luca=rankings]'), rkList = [];
        var RK_WORD = { score: 'Grey Score', price: 'lowest price per milligram', purity: 'average tested purity' };
        function rkVal(by, v) { return by === 'price' ? F.usd(v.min_price_mg) + ' a milligram' : by === 'purity' ? F.pct(v.avg_purity, 2) : F.score(v.grey_score) + ' out of 10'; }
        function rank(by) {
          var list = rkList = OB.ranked(by).slice(0, 8);
          rk.innerHTML = list.map(function (v, i) {
            var m = by === 'price' ? F.mg(v.min_price_mg) : by === 'purity' ? F.pct(v.avg_purity, 2) : OB.meter(v.grey_score);
            return '<li class="rv is-in" style="--d:' + i * 40 + 'ms"><a href="' + href('vendor', { slug: v.slug }) + '" data-luca="vendor:' + esc(v.slug) + '"' + (i === 0 ? ' data-luca-hot' : '') + '><span class="ob-num rk-r">' + String(i + 1).padStart(2, '0') + '</span>' + OB.mono(v) + '<span class="rk-n"><b>' + esc(v.name) + '</b><small>' + esc(v.region) + (v.ships_worldwide ? ' · worldwide' : '') + '</small></span>' + OB.scoreChip(v.grey_score, { bare: true }) + '<span class="ob-num rk-m">' + m + '</span></a></li>';
          }).join('');
          rkPanel.setAttribute('data-luca-label', 'The vendor rankings, by ' + RK_WORD[by] + '. ' + list[0].name + ' leads at ' + rkVal(by, list[0]) + ', then ' + list[1].name + '. Tap a row for the full dossier.');
        }
        rank('score');
        /* rows light up for Luca's hover too (a synthetic hover cannot trigger :hover) */
        ['mouseover', 'mouseout'].forEach(function (t) {
          ctx.listen(root.querySelector('.ob-intel2'), t, function (e) { var a = e.target.closest('.ob-rank a, .ob-rise a'); if (a && !(e.relatedTarget && a.contains(e.relatedTarget))) a.classList.toggle('is-lit', t === 'mouseover'); });
        });
        function spotRow(list, rows, item, keyOf) {
          rows.forEach(function (a) { a.classList.remove('is-spot'); });
          if (item === false) return null;
          var n = item == null ? 1 : /^\d+$/.test(String(item).trim()) ? +item : -1, q = String(item == null ? '' : item).toLowerCase().trim(), hit = -1;
          if (n >= 1) hit = n - 1;
          else for (var k = 0; k < list.length; k++) { var o = keyOf(list[k]); if (o.slug === q || o.name.toLowerCase() === q || (q.length > 2 && o.name.toLowerCase().indexOf(q) === 0)) { hit = k; break; } }
          var a = rows[hit]; if (!a) return null;
          a.classList.add('is-spot'); OB.say(keyOf(list[hit]).name + ', number ' + (hit + 1) + '.');
          return a;
        }
        ctx.spot('rankings', function (item) { return spotRow(rkList, Array.prototype.slice.call(rk.querySelectorAll('a')), item, function (v) { return v; }); });
        ctx.spot('rising', function (item) {
          return spotRow(D.trends, Array.prototype.slice.call(root.querySelectorAll('.ob-rise a')), item, function (t) { var c = G.compound(t.compound); return { slug: c.slug, name: c.name }; });
        });
        ctx.spot('supply', function (item) {
          var rows = Array.prototype.slice.call(root.querySelectorAll('.ob-depth__r'));
          rows.forEach(function (a) { a.classList.remove('is-spot'); }); if (item === false) return null;
          var q = String(item == null ? supply[0].k : item).toLowerCase(), a = rows.filter(function (r) { return r.getAttribute('data-cat').toLowerCase() === q; })[0] || rows.filter(function (r) { return r.getAttribute('data-cat').toLowerCase().indexOf(q) === 0; })[0];
          if (a) a.classList.add('is-spot'); return a || null;
        });
        ctx.listen(root, 'click', function (e) { var b = e.target.closest('[data-rk]'); if (!b) return; root.querySelectorAll('[data-rk]').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); rank(b.getAttribute('data-rk')); });
      }
    };
  };
})();

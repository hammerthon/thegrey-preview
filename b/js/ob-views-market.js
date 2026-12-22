/* Obsidian views, part 1: home (globe hero, board preview, Ask Luca, auction demo, dossiers, signals, live bids),
   compounds (the market board) and compound (instrument page with the order-book ladder). */
(function () {
  'use strict';
  var OB = window.OB, G = window.Grey, F = G.fmt, esc = F.esc, href = OB.href, I = OB.icon;

  /* ---------- shared bits ---------- */
  /* Page head. Default is the compact split (B-08): eyebrow + title on the left, lede + KPIs (or a CTA) on the right,
     so the working part of the page starts in the first viewport. o.flat keeps the old single flow (instrument hero). */
  OB.pageHead = function (o) {
    var crumbs = o.crumbs ? '<nav class="ob-crumbs" aria-label="Breadcrumb">' + o.crumbs.map(function (c) { return c[1] ? '<a href="' + c[1] + '">' + esc(c[0]) + '</a>' : '<span aria-current="page">' + esc(c[0]) + '</span>'; }).join('<i aria-hidden="true">/</i>') + '</nav>' : '';
    var lede = o.lede ? '<p class="ob-lede">' + o.lede + '</p>' : '';
    if (o.flat) return '<header class="ob-ph ob-wrap' + (o.cls ? ' ' + o.cls : '') + '">' + crumbs + '<p class="ob-eyebrow">' + o.eyebrow + '</p><h1 class="ob-h1">' + o.title + '</h1>' + lede + (o.extra || '') + '</header>';
    var side = lede + (o.extra || '');
    return '<header class="ob-ph ob-ph--c ob-wrap' + (o.cls ? ' ' + o.cls : '') + '">' + crumbs +
      '<div class="ob-ph__l"><p class="ob-eyebrow">' + o.eyebrow + '</p><h1 class="ob-h1">' + o.title + '</h1></div>' +
      (side ? '<div class="ob-ph__r">' + side + '</div>' : '') + '</header>';
  };
  var CATS = ['Metabolic', 'Repair', 'GH axis', 'Neuro', 'Longevity', 'Immune', 'Endocrine', 'Melanocortin'];
  OB.CATS = CATS;

  /* board rows (shared by home preview and the full board) */
  OB.boardRows = function (list) {
    return list.map(function (c, i) {
      var s = OB.cstats(c);
      return '<tr class="ob-brow rv" style="--d:' + Math.min(i, 12) * 28 + 'ms" data-luca="compound:' + esc(c.slug) + '" data-row-href="' + href('compound', { slug: c.slug }) + '">' +
        '<th scope="row" class="c-ins"><a href="' + href('compound', { slug: c.slug }) + '"><span class="ob-sym">' + esc(s.sym) + '</span><span class="c-n"><b>' + esc(c.name) + '</b><small>' + esc(c.category) + '</small></span></a></th>' +
        '<td class="c-ask"><span class="ob-num ob-num--lg">' + F.usd(c.min_price_mg) + '</span><small class="ob-unit">/mg</small></td>' +
        '<td class="c-chg">' + OB.chg(s.chg) + '</td>' +
        '<td class="c-spr"><span class="ob-num">' + F.usd(c.min_price_mg) + '–' + F.usd(c.max_price_mg).replace('$', '') + '</span><small>' + s.spreadPct.toFixed(0) + '% spread</small></td>' +
        '<td class="c-v"><span class="ob-num">' + c.vendor_count + '</span></td>' +
        '<td class="c-st"><span class="ob-num">' + s.inStock + '</span><small>of ' + s.offers + '</small></td>' +
        '<td class="c-sc">' + (s.topScore != null ? OB.scoreChip(s.topScore, { bare: true }) : '—') + '</td>' +
        '<td class="c-pu"><span class="ob-num">' + (s.purity ? F.pct(s.purity) : '—') + '</span></td>' +
        '<td class="c-sp">' + OB.viz.spark(s.series, { w: 92, h: 26 }) + '</td>' +
        '<td class="c-act"><button type="button" class="ob-btn ob-btn--sm ob-btn--line" data-act="pick-bid" data-c="' + esc(c.slug) + '" aria-haspopup="dialog" aria-expanded="false" aria-label="Add ' + esc(c.name) + ' to Bid List">' + I.plus + '<span>Bid</span></button></td>' +
        '</tr>';
    }).join('');
  };
  OB.boardHead = function (sort, dir) {
    var cols = [['ins', 'Instrument', 'name'], ['ask', 'Best ask', 'ask'], ['chg', '30d*', 'chg'], ['spr', 'Spread', 'spread'], ['v', 'Vendors', 'vendors'], ['st', 'In stock', 'stock'], ['sc', 'Top score', 'score'], ['pu', 'Purity', 'purity'], ['sp', 'Trend*', null], ['act', '<span class="ob-sr">Actions</span>', null]];
    return '<thead><tr>' + cols.map(function (c) {
      if (!c[2] || sort === undefined) return '<th scope="col" class="c-' + c[0] + '">' + c[1] + '</th>';
      var on = sort === c[2], aria = on ? (dir === 'asc' ? 'ascending' : 'descending') : 'none';
      return '<th scope="col" class="c-' + c[0] + '" aria-sort="' + aria + '"><button type="button" data-sort="' + c[2] + '" class="' + (on ? 'is-on' : '') + '">' + c[1] + '<i aria-hidden="true">' + (on ? (dir === 'asc' ? '↑' : '↓') : '↕') + '</i></button></th>';
    }).join('') + '</tr></thead>';
  };
  function rowNav(root, ctx) {   // whole board rows are clickable (links inside stay the accessible path)
    ctx.listen(root, 'click', function (e) {
      if (e.target.closest('a, button, input, select, label')) return;
      var tr = e.target.closest('[data-row-href]'); if (tr) location.hash = tr.getAttribute('data-row-href');
    });
  }
  OB.rowNav = rowNav;

  /* ======================= HOME ======================= */
  OB.views.home = function (p, ctx) {
    var D = G.data, vendors = G.vendors(), comps = G.compounds();
    var listings = vendors.reduce(function (s, v) { return s + v.listings.length; }, 0);
    var board = comps.slice().sort(function (a, b) { return (b.trend || 0) - (a.trend || 0) || b.vendor_count - a.vendor_count; }).slice(0, 8);
    var top = OB.ranked().slice(0, 4);
    var chips = ['Who sells Retatrutide for the least per mg?', 'Which vendor has the best testing for BPC-157?', 'Which vendors ship to Canada?', 'Build a Bid List: BPC-157 and TB-500, 20 vials each'];
    var won = G.wins.feed({ limit: 6 });
    var heatTop = D.heat.slice().sort(function (a, b) { return b.activity - a.activity; });
    var globeLabel = 'The live buyer globe. Glows mark where buyers are, brightest in ' + heatTop[0].country + ', then ' + heatTop[1].country + '; arcs are bid requests reaching vendor regions. Illustrative.';
    var html =
      '<section class="ob-hero" aria-labelledby="ob-hero-t">' +
        '<div class="ob-hero__grid ob-wrap">' +
          '<div class="ob-hero__txt">' +
            '<p class="ob-eyebrow ob-eyebrow--live"><i class="ob-pulse" aria-hidden="true"></i>The Grey · the exchange for verified supply</p>' +
            '<h1 class="ob-display" id="ob-hero-t"><span class="ln"><span>Trust isn\u2019t given.</span></span><span class="ln"><em>It\u2019s verified.</em></span></h1>' +
            '<p class="ob-lede ob-hero__lede">' + vendors.length + ' vetted vendors. ' + listings + ' live offers, priced per milligram. Every lot backed by a third-party lab report. Compare in the open, then make them compete for your order.</p>' +
            '<form class="ob-hs" role="search" autocomplete="off"><label class="ob-sr" for="ob-hs-q">Search compounds and vendors</label>' + I.search +
              '<input id="ob-hs-q" type="search" data-luca="search" placeholder="Try \u201creta\u201d, \u201cBPC\u201d or a vendor name" role="combobox" aria-expanded="false" aria-controls="ob-hs-list" aria-autocomplete="list">' +
              '<button type="submit" class="ob-hs__go" aria-label="Search">' + I.arrow + '</button>' +
              '<div class="ob-hs__list" id="ob-hs-list" role="listbox" aria-label="Suggestions" hidden></div></form>' +
            '<p class="ob-hs__trend"><span>Trending</span>' + (D.trending_searches || []).map(function (n) { var c = G.compound(n); return c ? '<a href="' + href('compound', { slug: c.slug }) + '">' + esc(c.name) + '</a>' : ''; }).join('') + '</p>' +
            '<div class="ob-hero__cta"><a class="ob-btn ob-btn--gold ob-btn--lg" href="' + href('compounds') + '">Enter the market ' + I.arrow + '</a><a class="ob-btn ob-btn--line ob-btn--lg" href="' + href('bidding') + '">Start an auction</a></div>' +
          '</div>' +
          '<div class="ob-hero__globe" data-luca-figure="globe" data-luca-label="' + esc(globeLabel) + '">' +
            '<span class="ob-globe-hot" data-luca-hot></span><span class="ob-globe-spot"></span>' +
            '<canvas class="ob-globe" tabindex="0" role="img" aria-label="Globe of buyer activity. Glows mark buyer countries; arcs show bid requests travelling to vendor regions. Drag or use the arrow keys to turn it. Illustrative."></canvas>' +
            '<div class="ob-globe-tip" aria-hidden="true"></div>' +
            '<div class="ob-feed" aria-hidden="true"><p class="ob-feed__h"><i class="ob-pulse"></i>Bid requests in flight <em>simulated</em></p><ol class="ob-feed__l"></ol>' +
            '<p class="ob-globe-leg"><span><i class="lg-glow"></i>Buyers</span><span><i class="lg-hub"></i>Vendor region</span><span><i class="lg-arc"></i>Request</span></p></div>' +
          '</div>' +
        '</div>' +
        '<div class="ob-wrap"><dl class="ob-stats">' +
          stat(vendors.length, 'Vetted vendors') + stat(listings, 'Live offers') + stat(D.coas.length, 'Lab reports on file') + stat(comps.length, 'Instruments') + stat(D.heat.length, 'Buyer countries') +
        '</dl></div>' +
      '</section>' +

      /* 01 board */
      '<section class="ob-sec" aria-labelledby="h-board"><div class="ob-wrap">' +
        secHead('01', 'The board', 'h-board', 'Every compound, <em>an instrument.</em>', 'Best ask per milligram, the spread across vendors, how deep the in-stock book is and the best Grey Score carrying it.', '<a class="ob-link ob-link--arrow" href="' + href('compounds') + '">Open the full board ' + I.arrow + '</a>') +
        '<div class="ob-board-wrap rv"><table class="ob-board">' + OB.boardHead() + '<tbody>' + OB.boardRows(board) + '</tbody></table></div>' +
        '<p class="ob-fine ob-board-note">* 30-day change and trend lines are illustrative. Prices are per mg from current vendor listings.</p>' +
      '</div></section>' +

      /* 02 luca */
      '<section class="ob-sec ob-luca" aria-labelledby="h-luca"><div class="ob-wrap"><div class="ob-luca__card rv">' +
        '<div class="ob-luca__aura" aria-hidden="true"><i></i><i></i><i></i><b></b></div>' +
        '<div class="ob-luca__txt"><p class="ob-eyebrow">02 · Your personal shopper</p><h2 class="ob-h2" id="h-luca">Ask <em>Luca.</em></h2>' +
          '<p>He reads every listing, lab report and bid on the exchange. Ask in plain English: he answers with numbers and sources, builds your Bid List and sends it out when you say so.</p></div>' +
        '<div class="ob-luca__ask"><form class="ob-luca__form" data-luca-form><label for="ob-luca-q" class="ob-sr">Ask Luca</label>' +
          '<input id="ob-luca-q" type="text" placeholder="Ask about a compound, a vendor or an order\u2026" autocomplete="off"><button type="submit" class="ob-btn ob-btn--gold">' + I.spark + ' Ask Luca</button></form>' +
          '<ul class="ob-luca__chips" aria-label="Suggested questions">' + chips.map(function (q) { return '<li><button type="button" class="ob-chip" data-luca-ask="' + esc(q) + '">' + esc(q) + '</button></li>'; }).join('') + '</ul>' +
          '<p class="ob-fine">Research use only. Luca never gives dosing or medical advice.</p></div>' +
      '</div></div></section>' +

      /* 03 auction */
      '<section class="ob-sec" aria-labelledby="h-auction"><div class="ob-wrap ob-split">' +
        '<div>' + secHead('03', 'The auction room', 'h-auction', 'Send it out. <em>Let them beat the price.</em>', 'Your list goes to every vendor who stocks all of it. Each gets 24 hours to answer with an offer of their own, at or under their listed prices; you never name a price. Even the most expensive vendor can come back under the cheapest listing. Accept any offer at once, or decline and ask for better.', '<a class="ob-btn ob-btn--line" href="' + href('bidding') + '">Build a Bid List ' + I.arrow + '</a>') +
          '<ol class="ob-steps">' + [['Build', 'Add compounds, vial size and quantity. Up to 20 lines.'], ['Send', 'Every vendor with all of it in stock receives it, and gets 24 hours.'], ['Vendors offer', 'A lower price, a percentage off, free shipping: their call, never above their listings.'], ['Accept', 'Any time. The others hear it was won by another vendor. No winner? Buy at full price or send again.']].map(function (s, i) { return '<li class="rv" style="--d:' + i * 80 + 'ms"><span class="ob-num">0' + (i + 1) + '</span><b>' + s[0] + '</b><p>' + s[1] + '</p></li>'; }).join('') + '</ol></div>' +
        '<div class="ob-demo rv" aria-label="Animated example: five vendors answer a request; the most expensive one comes back under the lowest listed price and is accepted" role="img"><div class="ob-demo__hd"><span class="ob-eyebrow"><i class="ob-pulse"></i>Example request · 3 lines · 60 vials</span><span class="ob-demo__t"><small>Vendors have</small> <b class="ob-num">24:00:00</b></span></div>' +
          '<p class="ob-demo__low"><span>Lowest listed on The Grey</span><b class="ob-num"></b></p><ol class="ob-demo__l"></ol><div class="ob-demo__seal" aria-hidden="true"></div><p class="ob-demo__ft">Demo animation · listed prices from the board, offers illustrative</p></div>' +
      '</div></section>' +

      /* 04 dossiers */
      '<section class="ob-sec" aria-labelledby="h-dos"><div class="ob-wrap">' +
        secHead('04', 'Dossiers', 'h-dos', 'Read the file <em>before you trust.</em>', 'Every vendor carries a Grey Score built from six weighted dimensions: testing, COA freshness, lab diversity, price transparency, fulfilment and responsiveness.', '<a class="ob-link ob-link--arrow" href="' + href('vendors') + '">All ' + vendors.length + ' dossiers ' + I.arrow + '</a>') +
        '<div class="ob-dgrid ob-dgrid--4">' + top.map(function (v, i) { return OB.dossierCard(v, i); }).join('') + '</div>' +
      '</div></section>' +

      /* 05 signals */
      '<section class="ob-sec" aria-labelledby="h-sig"><div class="ob-wrap">' +
        secHead('05', 'Intelligence', 'h-sig', 'The market, <em>read daily.</em>', 'Signals from searches, vetting, shipping scans and fresh lab results across the exchange.', '<a class="ob-link ob-link--arrow" href="' + href('intelligence') + '">Open intelligence ' + I.arrow + '</a>') +
        OB.signalsHTML() +
      '</div></section>' +

      /* 06 ledger */
      '<section class="ob-sec" aria-labelledby="h-won"><div class="ob-wrap ob-split ob-split--r">' +
        '<div>' + secHead('06', 'Live bids', 'h-won', 'Won, <em>as it happens.</em>', 'Public by design: who won, the items, the total and what the buyer saved against listed prices. Never the buyer.', '<a class="ob-link ob-link--arrow" href="' + href('bids-won') + '">All live bids ' + I.arrow + '</a>') + '</div>' +
        '<ol class="ob-wins ob-wins--home rv" data-homewins>' + won.map(function (w) { return OB.winRow(w); }).join('') + '</ol>' +
      '</div></section>' +

      /* 07 vendors */
      '<section class="ob-sec ob-sec--last" aria-labelledby="h-ven"><div class="ob-wrap"><div class="ob-cta rv">' +
        '<div><p class="ob-eyebrow">07 · For vendors</p><h2 class="ob-h2" id="h-ven">A seat on the exchange. <em>$2,000 a month.</em></h2><p>Plus 15% commission on closed bids, and nothing on bids you lose. Unlimited listings and COAs, a public Grey Score, and every Bid List that matches your stock.</p></div>' +
        '<div class="ob-cta__b"><a class="ob-btn ob-btn--gold ob-btn--lg" href="' + href('apply') + '">Apply to list ' + I.arrow + '</a><a class="ob-btn ob-btn--line ob-btn--lg" href="' + href('pricing') + '">See membership</a></div>' +
      '</div></div></section>';

    function stat(n, l) { return '<div class="rv"><dt>' + l + '</dt><dd class="ob-num" data-count-to="' + n + '">' + n + '</dd></div>'; }
    function secHead(n, k, id, t, d, extra) {
      return '<header class="ob-sh rv"><p class="ob-eyebrow">' + n + ' · ' + k + '</p><h2 class="ob-h2" id="' + id + '">' + t + '</h2><p class="ob-sh__d">' + d + '</p>' + (extra ? '<div class="ob-sh__x">' + extra + '</div>' : '') + '</header>';
    }

    return {
      title: 'Private exchange for verified supply', html: html,
      mount: function (root) {
        OB.countUp(root.querySelector('.ob-stats'));
        rowNav(root, ctx);
        // globe
        var cv = root.querySelector('.ob-globe');
        var regions = {}; vendors.forEach(function (v) { (regions[v.region] = regions[v.region] || []).push(v); });
        var hubs = Object.keys(regions).map(function (r) { var h = OB.country(r); return h ? { country: r, lat: h.lat, lng: h.lng, vendors: regions[r] } : null; }).filter(Boolean);
        var feed = root.querySelector('.ob-feed__l'), n = 0;
        var gHot = root.querySelector('.ob-globe-hot'), gSpot = root.querySelector('.ob-globe-spot'), gTop = D.heat.indexOf(heatTop[0]), gSpotI = -1, globe = null;
        function ride(el, i) {   // a marker that rides on a country; parked at the globe's centre while it is round the back
          var q = globe && globe.pos(i); if (!q) return;
          var x = q.front ? q.x : q.cx, y = q.front ? q.y : q.cy;
          el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        }
        globe = OB.viz.globe(cv, {
          onDraw: function () { ride(gHot, gTop); if (gSpotI >= 0) ride(gSpot, gSpotI); },
          heat: D.heat, hubs: hubs, tip: root.querySelector('.ob-globe-tip'),
          onArc: function (arc) {
            var r = OB.seeded(arc.from.country + arc.id), list = arc.to.vendors, v = list[Math.floor(r() * list.length)], lines = 1 + Math.floor(r() * 4);
            var li = document.createElement('li'); n++;
            li.innerHTML = '<span class="f-c">' + esc(arc.from.country) + '</span><i aria-hidden="true">→</i><span class="f-v">' + esc(v.name) + '</span><span class="f-m ob-num">' + lines + ' line' + (lines > 1 ? 's' : '') + '</span>';
            feed.insertBefore(li, feed.firstChild); while (feed.children.length > 4) feed.lastChild.remove();
          }
        });
        ctx.cleanups.push(function () { globe.destroy(); });
        /* Luca's hover on the hot spot turns the busiest country to the front and shows its tooltip */
        var gOn = false;
        ['pointerover', 'mouseover'].forEach(function (t) { ctx.listen(gHot, t, function () { if (!gOn) { gOn = true; globe.focus(gTop, 8000); } }); });
        ['pointerleave', 'mouseleave'].forEach(function (t) { ctx.listen(gHot, t, function () { if (gOn) { gOn = false; if (gSpotI < 0) globe.focus(-1); } }); });
        function gIndex(item) {
          if (item == null) return gTop;
          if (/^\d+$/.test(String(item).trim())) { var nn = +item; return nn >= 1 && nn <= heatTop.length ? D.heat.indexOf(heatTop[nn - 1]) : -1; }
          var q = String(item).toLowerCase().replace(/^the\s+/, '').replace(/[^a-z ]/g, '').trim(), alias = { usa: 'us', america: 'us', uk: 'gb', britain: 'gb', england: 'gb', uae: 'ae', emirates: 'ae', dubai: 'ae', korea: 'kr', holland: 'nl' };
          q = alias[q] || q;
          for (var k = 0; k < D.heat.length; k++) if (q && (D.heat[k].code.toLowerCase() === q || D.heat[k].country.toLowerCase() === q)) return k;
          for (k = 0; k < D.heat.length; k++) if (q.length > 2 && D.heat[k].country.toLowerCase().indexOf(q) === 0) return k;
          return -1;
        }
        /* GreyPage.spotlight('globe', 'India'): turn that country to the front, show its tooltip, return a marker riding on it */
        ctx.spot('globe', function (item) {
          if (item === false) { gSpotI = -1; gSpot.classList.remove('is-on'); globe.focus(-1); return null; }
          var i = gIndex(item); if (i < 0) return null;
          gSpotI = i; globe.focus(i, 9000); ride(gSpot, i); gSpot.classList.add('is-on');
          var h = D.heat[i]; OB.say(h.country + ': buyer activity ' + Math.round(h.activity * 100) + ' of 100, ' + h.bids_won + ' bids won.');
          clearTimeout(gSpotT); gSpotT = setTimeout(function () { gSpotI = -1; gSpot.classList.remove('is-on'); }, 9000);
          return gSpot;
        });
        var gSpotT = 0; ctx.cleanups.push(function () { clearTimeout(gSpotT); });
        heroSearch(root, ctx);
        // Luca box
        var lf = root.querySelector('[data-luca-form]');
        ctx.listen(lf, 'submit', function (e) { e.preventDefault(); var q = lf.querySelector('input').value.trim(); if (!q) { lf.querySelector('input').focus(); return; } OB.askLuca(q); lf.querySelector('input').value = ''; });
        auctionDemo(root.querySelector('.ob-demo'), ctx);
        var hw = root.querySelector('[data-homewins]');   // the live bids teaser keeps moving while home is open
        G.wins.startLive(); ctx.cleanups.push(function () { G.wins.stopLive(); });
        ctx.on('wins:new', function () { hw.innerHTML = G.wins.feed({ limit: 6 }).map(function (w, i) { return OB.winRow(w, { fresh: i === 0 }); }).join(''); });
      }
    };
  };

  function heroSearch(root, ctx) {
    var form = root.querySelector('.ob-hs'), inp = form.querySelector('input'), list = form.querySelector('.ob-hs__list'), items = [], sel = -1;
    function close() { list.hidden = true; inp.setAttribute('aria-expanded', 'false'); sel = -1; }
    function draw() {
      var q = inp.value.trim(); if (!q) { close(); return; }
      var brand = Object.keys(G.brands || {}).filter(function (b) { return q.toLowerCase().indexOf(b) >= 0; })[0];
      var s = brand ? { compounds: [], vendors: [] } : G.search(q, 5);
      items = s.compounds.slice(0, 5).map(function (c) { var st = OB.cstats(c); return { h: href('compound', { slug: c.slug }), key: 'compound:' + c.slug, html: '<span class="ob-sym">' + esc(st.sym) + '</span><span><b>' + esc(c.name) + '</b><small>' + esc(c.category) + ' · ' + c.vendor_count + ' vendors</small></span><span class="ob-num">' + F.mg(c.min_price_mg) + '</span>' }; })
        .concat(s.vendors.slice(0, 4).map(function (v) { return { h: href('vendor', { slug: v.slug }), key: 'vendor:' + v.slug, html: OB.mono(v) + '<span><b>' + esc(v.name) + '</b><small>' + esc(v.region) + ' · ' + v.listing_count + ' listings</small></span>' + OB.scoreChip(v.grey_score, { bare: true }) }; }));
      items.push({ ask: q, html: '<span class="ob-cmdk__ic">' + I.spark + '</span><span><b>Ask Luca: \u201c' + esc(q) + '\u201d</b><small>' + (brand ? 'The Grey lists research compounds only, not branded medicines.' : 'Answers with sources from the exchange') + '</small></span>' });
      list.innerHTML = items.map(function (it, i) { return '<a role="option" id="ob-hs-o' + i + '" class="ob-hs__it' + (i === sel ? ' is-sel' : '') + '" href="' + (it.h || '#') + '"' + (it.key ? ' data-luca="' + esc(it.key) + '"' : '') + (it.ask ? ' data-luca-ask="' + esc(it.ask) + '"' : '') + ' aria-selected="' + (i === sel) + '">' + it.html + '</a>'; }).join('');
      list.hidden = false; inp.setAttribute('aria-expanded', 'true');
      inp.setAttribute('aria-activedescendant', sel >= 0 ? 'ob-hs-o' + sel : '');
    }
    ctx.listen(inp, 'input', function () { sel = -1; draw(); });
    ctx.listen(inp, 'focus', draw);
    ctx.listen(inp, 'keydown', function (e) {
      if (list.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(-1, sel - 1); draw(); }
      else if (e.key === 'Escape') { close(); }
    });
    ctx.listen(form, 'submit', function (e) {
      e.preventDefault(); var it = items[sel >= 0 ? sel : 0]; if (!inp.value.trim()) { OB.openCmdk(); return; }
      if (!it) return; close(); if (it.ask) OB.askLuca(it.ask); else location.hash = it.h;
    });
    ctx.listen(document, 'click', function (e) { if (!form.contains(e.target)) close(); });
  }

  /* the looping auction demo on home: five vendors answer one request with their own offers; the vendor with the
     highest listed prices comes back under the lowest listing on The Grey, and that offer is accepted */
  function auctionDemo(box, ctx) {
    var items = [{ compound: 'BPC-157', size: '10mg', qty: 20 }, { compound: 'TB-500', size: '10mg', qty: 20 }, { compound: 'GHK-Cu', size: '10mg', qty: 20 }];
    var m = G.bidList.match(items).vendors.filter(function (x) { return !x.belowFloor; }).slice(0, 5); if (m.length < 3) { box.hidden = true; return; }
    var list = box.querySelector('.ob-demo__l'), clock = box.querySelector('.ob-demo__t b'), clockK = box.querySelector('.ob-demo__t small'), seal = box.querySelector('.ob-demo__seal');
    var rows = m.map(function (x) { var r = OB.seeded(x.vendor.slug)(); return { v: x.vendor, list: +(x.total + [18, 25, 35, 45][Math.floor(r * 4)]).toFixed(2), r: r }; });
    var lowest = Math.min.apply(null, rows.map(function (b) { return b.list; })), dear = rows.slice().sort(function (a, b) { return b.list - a.list; })[0];
    var KINDS = [['8% off the whole order', 0.92], ['Free shipping', 0], ['Lower price', 0.94], ['5% off the whole order', 0.95]];
    var bids = rows.map(function (b, i) {
      var total, label;
      if (b === dear) { total = +(lowest * 0.94).toFixed(2); label = 'Beats the lowest listed price'; }
      else { var k = KINDS[i % KINDS.length]; label = k[0]; total = k[1] ? +(b.list * k[1]).toFixed(2) : +(b.list - [18, 25, 35, 45][Math.floor(b.r * 4)]).toFixed(2); }
      return { v: b.v, list: b.list, total: Math.min(total, b.list), label: label, beat: b === dear, at: 700 + i * 950 + Math.round(b.r * 500) };
    });
    var beat = bids.filter(function (b) { return b.beat; })[0], minOther = Math.min.apply(null, bids.filter(function (b) { return !b.beat; }).map(function (b) { return b.total; }));
    beat.total = +Math.min(beat.total, minOther * 0.985).toFixed(2);   // the story: the dearest listing wins with the lowest offer
    bids.sort(function (a, b) { return a.at - b.at; });
    var lastAt = bids[bids.length - 1].at;
    box.querySelector('.ob-demo__low b').textContent = F.usd(lowest);
    var shown = [], t0 = 0, raf = 0, phase = 0, still = OB.reduced(), DAYMS = 864e5;
    function draw() {
      var sorted = shown.slice().sort(function (a, b) { return a.total - b.total; });
      var first = {}; Array.prototype.forEach.call(list.children, function (li) { first[li.getAttribute('data-v')] = li.getBoundingClientRect().top; });
      list.innerHTML = sorted.map(function (b, i) {
        return '<li data-v="' + b.v.slug + '" class="' + (b.isNew ? 'is-new ' : '') + (b.beat ? 'is-beat ' : '') + (phase === 2 && i === 0 ? 'is-won' : phase === 2 ? 'is-closed' : '') + '"><span class="ob-num d-r">0' + (i + 1) + '</span>' +
          '<span class="d-v">' + esc(b.v.name) + '<small>' + (phase === 2 && i > 0 ? 'Told: won by another vendor' : esc(b.label)) + '</small></span>' + OB.scoreChip(b.v.grey_score, { bare: true }) +
          '<span class="ob-num d-t"><s>' + F.usd(b.list) + '</s>' + F.usd(b.total) + '</span></li>';
      }).join('');
      if (!still) Array.prototype.forEach.call(list.children, function (li) {
        var k = li.getAttribute('data-v'); if (first[k] == null) return; var dy = first[k] - li.getBoundingClientRect().top; if (!dy) return;
        li.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
      shown.forEach(function (b) { b.isNew = false; });
    }
    function setClock(el) {   // 24 hours squeezed into the loop: about 9 simulated minutes per real second
      var sim = Math.min(DAYMS, el * 540);
      if (phase === 2) { clockK.textContent = 'Accepted after'; clock.textContent = F.clock(sim); return; }
      clockK.textContent = 'Vendors have'; clock.textContent = F.clock(DAYMS - sim);
    }
    function tick(t) {
      raf = 0; if (!document.contains(box)) return;
      if (!t0) t0 = t; var el = t - t0;
      if (phase === 0) setClock(el);
      bids.forEach(function (b) { if (el >= b.at && shown.indexOf(b) < 0) { b.isNew = true; shown.push(b); draw(); } });
      if (phase === 0 && shown.length === bids.length && el > lastAt + 1400) { phase = 2; setClock(el); draw(); seal.innerHTML = OB.viz.seal('Accepted', 'The Grey'); seal.classList.add('is-on'); }
      if (phase === 2 && el > lastAt + 5600) { phase = 0; shown = []; t0 = t; seal.classList.remove('is-on'); list.innerHTML = ''; }
      raf = requestAnimationFrame(tick);
    }
    if (still) { shown = bids.slice(); phase = 2; draw(); clockK.textContent = 'Accepted after'; clock.textContent = '00:41:00'; return; }
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { if (!raf) raf = requestAnimationFrame(tick); } else if (raf) { cancelAnimationFrame(raf); raf = 0; } });
    io.observe(box); ctx.cleanups.push(function () { io.disconnect(); if (raf) cancelAnimationFrame(raf); });
  }

  /* dossier card (home + vendors) */
  OB.dossierCard = function (v, i) {
    var dims = OB.dims(v);
    return '<a class="ob-dc rv" style="--d:' + Math.min(i || 0, 8) * 50 + 'ms" href="' + href('vendor', { slug: v.slug }) + '" data-luca="vendor:' + esc(v.slug) + '">' +
      '<div class="ob-dc__top"><span class="ob-num ob-dc__no">Nº ' + String(OB.rankOf(v)).padStart(2, '0') + '</span>' + (v.badge ? '<span class="ob-tag">' + esc(v.badge.label) + '</span>' : '') + (v.ships_worldwide ? '<span class="ob-tag ob-tag--q">Worldwide</span>' : '') + '</div>' +
      '<div class="ob-dc__mid"><div><h3 class="ob-dc__n">' + esc(v.name) + '</h3><p class="ob-dc__r">' + esc(v.region) + ' · since ' + esc(v.member_since) + '</p></div>' +
        OB.viz.radar(dims, { size: 128, dots: false, cls: 'ob-radar--mini', title: v.name + ' score shape (illustrative)' }) + '</div>' +
      '<div class="ob-dc__sc"><span class="ob-num ob-dc__g">' + F.score(v.grey_score) + '</span><span class="ob-dc__b">' + F.scoreLabel(v.grey_score) + '<br>' + OB.meter(v.grey_score) + '</span></div>' +
      '<dl class="ob-dc__f"><div><dt>From</dt><dd class="ob-num">' + F.mg(v.min_price_mg) + '</dd></div><div><dt>Avg purity</dt><dd class="ob-num">' + (v.avg_purity ? F.pct(v.avg_purity, 2) : '—') + '</dd></div><div><dt>Offers</dt><dd class="ob-num">' + v.listing_count + '</dd></div><div><dt>Ships</dt><dd class="ob-num">' + v.ship_days[0] + '–' + v.ship_days[1] + 'd</dd></div></dl>' +
      '</a>';
  };
  OB.signalsHTML = function () {
    var low = function (l) { var w = l.split(' ')[0]; return G.compound(w) || /^[A-Z]{2}/.test(w) ? l : l.charAt(0).toLowerCase() + l.slice(1); };
    var says = 'Market signals from the last 30 days: ' + G.data.signals.map(function (s) { return low(s.label) + ' ' + (s.dir === 'up' ? 'up' : 'down') + ' ' + s.value + '%'; }).join(', ') + '. Shorter shipping is the good kind of down.';
    return '<div class="ob-sig" data-luca="signals" data-luca-figure="signals" data-luca-label="' + esc(says) + '">' + G.data.signals.map(function (s, i) {
      var good = s.dir === 'down' ? 'faster' : 'up';
      return '<div class="ob-sig__i rv" style="--d:' + i * 70 + 'ms"><p class="ob-sig__v"><span class="ob-num" data-count-to="' + s.value + '">' + s.value + '</span><i>%</i><span class="ob-sig__a ' + (s.dir === 'down' ? 'is-dn' : 'is-up') + '" aria-label="' + (s.dir === 'down' ? 'down' : 'up') + '">' + (s.dir === 'down' ? '▼' : '▲') + '</span></p>' +
        '<p class="ob-sig__l">' + esc(s.label) + (good === 'faster' ? ' <em>(faster)</em>' : '') + '</p><p class="ob-sig__s">' + esc(s.sub) + '</p></div>';
    }).join('') + '</div>';
  };
  /* one won bid (Grey.wins): who won, the items, the total and the savings. Never the buyer. */
  OB.winRow = function (w, o) {
    o = o || {};
    var items = w.items.map(function (i) { return i.qty + ' × ' + i.compound + ' ' + i.size; }).join(' · ');
    return '<li class="ob-wr' + (o.fresh ? ' is-fresh' : '') + (w.mine ? ' is-mine' : '') + '"><span class="ob-wr__w ob-num">' + esc(F.ago(w.at)) + '</span>' +
      '<span class="ob-wr__v"><small>' + (w.mine ? 'Yours · won by' : 'Won by') + '</small><a href="' + href('vendor', { slug: w.vendor }) + '">' + esc(w.vendorName) + '</a></span>' +
      '<span class="ob-wr__i">' + esc(items) + '<small>' + esc(w.offer && w.offer.label ? w.offer.label : 'Offer') + ' · ' + F.plural(w.bids, 'offer') + ' from ' + F.plural(w.invited, 'vendor') + '</small></span>' +
      '<span class="ob-wr__m"><b class="ob-num">' + F.usd(w.total) + '</b><small class="ob-num">' + (w.saved > 0 ? '<s>' + F.usd(w.listTotal) + '</s> saved ' + F.usd(w.saved) + ' · ' + F.pct(w.savedPct, 1) : 'at listed prices') + '</small></span></li>';
  };
  OB.ledgerRow = function (b) {
    return '<li class="ob-lr"><span class="ob-lr__w ob-num">' + esc(b.when) + '</span><span class="ob-lr__t"><b>' + esc(b.title) + '</b><small>' + esc(b.detail) + '</small></span>' +
      '<span class="ob-lr__c">' + I.globe + esc(b.buyer_country) + '</span><span class="ob-lr__m ob-num">' + F.plural(b.bids, 'bid') + ' · first in ' + esc(b.first_bid_in) + '</span></li>';
  };

  /* ======================= COMPOUNDS (the board) ======================= */
  OB.views.compounds = function (p, ctx) {
    var st = { cat: p.cat || '', sort: p.sort || 'vendors', dir: p.dir || (p.sort === 'ask' || p.sort === 'name' ? 'asc' : 'desc'), q: p.q || '' };
    var comps = G.compounds(), totalOffers = 0, inStock = 0;
    comps.forEach(function (c) { var s = OB.cstats(c); totalOffers += s.offers; inStock += s.inStock; });
    var avgSpread = comps.reduce(function (s, c) { return s + OB.cstats(c).spreadPct; }, 0) / comps.length;
    var html = OB.pageHead({ eyebrow: 'The market board', title: 'Twenty-five instruments. <em>One price per milligram.</em>',
        lede: 'Every research compound on the exchange, quoted like an instrument: best ask, spread, depth of in-stock offers and the best-scored vendor carrying it. Select a row for the full order book.',
        extra: '<dl class="ob-kpis"><div><dt>Offers</dt><dd class="ob-num">' + totalOffers + '</dd></div><div><dt>In stock</dt><dd class="ob-num">' + inStock + '</dd></div><div><dt>Avg spread</dt><dd class="ob-num">' + avgSpread.toFixed(0) + '%</dd></div><div><dt>Lab reports</dt><dd class="ob-num">' + G.data.coas.length + '</dd></div></dl>' }) +
      '<section class="ob-wrap ob-pad-b">' +
        '<div class="ob-tools">' +
          '<div class="ob-field ob-field--search">' + I.search + '<label class="ob-sr" for="ob-bq">Filter instruments</label><input id="ob-bq" type="search" placeholder="Filter: name, alias or category" value="' + esc(st.q) + '"></div>' +
          '<div class="ob-cats" role="group" aria-label="Category"><button type="button" data-cat="" class="ob-chip' + (!st.cat ? ' is-on' : '') + '" aria-pressed="' + !st.cat + '">All</button>' +
            CATS.map(function (c) { var on = st.cat === c; return '<button type="button" data-cat="' + esc(c) + '" class="ob-chip' + (on ? ' is-on' : '') + '" aria-pressed="' + on + '">' + esc(c) + '</button>'; }).join('') + '</div>' +
        '</div>' +
        '<div class="ob-board-wrap"><table class="ob-board ob-board--full"><caption class="ob-sr">Market board: compounds with best ask, spread, vendors, stock, top Grey Score and purity</caption><thead></thead><tbody></tbody></table>' +
        '<div class="ob-empty ob-empty--inline" hidden><p class="ob-empty__t">No instrument matches.</p><p>Clear the filter or ask Luca what you are looking for.</p><button type="button" class="ob-btn ob-btn--line" data-clear>Clear filters</button></div></div>' +
        '<p class="ob-fine ob-board-note">* 30-day change and trend lines are illustrative. Prices are per mg from current vendor listings. Research use only.</p>' +
      '</section>';
    return {
      title: 'Market board', html: html,
      mount: function (root) {
        var tb = root.querySelector('.ob-board tbody'), th = root.querySelector('.ob-board thead'), empty = root.querySelector('.ob-empty--inline'), q = root.querySelector('#ob-bq');
        function key(c) {
          var s = OB.cstats(c);
          return { name: c.name, ask: c.min_price_mg, chg: s.chg, spread: s.spreadPct, vendors: c.vendor_count, stock: s.inStock, score: s.topScore || 0, purity: s.purity || 0 }[st.sort];
        }
        function draw(first) {
          var ql = st.q.trim().toLowerCase(), hits = ql ? G.findCompounds(ql).map(function (f) { return f.compound.slug; }) : [];
          var list = comps.filter(function (c) {
            if (st.cat && c.category !== st.cat) return false;
            if (!ql) return true;
            return hits.indexOf(c.slug) >= 0 || c.name.toLowerCase().indexOf(ql) >= 0 || c.category.toLowerCase().indexOf(ql) >= 0 || (c.aliases || []).some(function (a) { return a.indexOf(ql) === 0; });
          });
          list.sort(function (a, b) { var x = key(a), y = key(b), r = typeof x === 'string' ? x.localeCompare(y) : x - y; return st.dir === 'asc' ? r : -r; });
          th.innerHTML = OB.boardHead(st.sort, st.dir).replace(/^<thead>|<\/thead>$/g, '');
          tb.innerHTML = OB.boardRows(list);
          empty.hidden = !!list.length;
          OB.reveal(tb);
          if (!first) OB.setQuery({ cat: st.cat, sort: st.sort !== 'vendors' ? st.sort : '', dir: st.sort !== 'vendors' ? st.dir : '', q: st.q });
          OB.say(list.length + ' instruments');
        }
        draw(true);
        rowNav(root, ctx);
        ctx.listen(q, 'input', function () { st.q = q.value; draw(); });
        ctx.listen(root, 'click', function (e) {
          var c = e.target.closest('[data-cat]');
          if (c) { st.cat = c.getAttribute('data-cat'); root.querySelectorAll('[data-cat]').forEach(function (b) { var on = b === c; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }); draw(); return; }
          var s = e.target.closest('[data-sort]');
          if (s) { var k = s.getAttribute('data-sort'); if (st.sort === k) st.dir = st.dir === 'asc' ? 'desc' : 'asc'; else { st.sort = k; st.dir = k === 'ask' || k === 'name' ? 'asc' : 'desc'; } draw(); var nb = root.querySelector('[data-sort="' + k + '"]'); if (nb) nb.focus(); return; }
          if (e.target.closest('[data-clear]')) { st.q = ''; st.cat = ''; q.value = ''; root.querySelectorAll('[data-cat]').forEach(function (b) { var on = !b.getAttribute('data-cat'); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }); draw(); }
        });
      }
    };
  };

  /* ======================= COMPOUND (instrument) ======================= */
  OB.views.compound = function (p, ctx) {
    var c = G.compound(p.slug);
    if (!c) return { title: 'Not found', html: OB.pageHead({ eyebrow: 'Market board', title: 'That instrument isn\u2019t listed.', lede: 'It may have been renamed. <a href="' + href('compounds') + '">Back to the board</a>.' }) };
    var s = OB.cstats(c), best = s.best, bestV = best ? G.vendor(best.vendor_slug) : null;
    var st = { size: p.size || 'all', stock: p.inStock === '0' ? false : true, sort: p.sort || 'price', min: p.minScore ? +p.minScore : 0, region: p.region || '', ww: p.worldwide === '1' || p.worldwide === 'true' };
    var tested = G.bestTested(c, 1)[0];
    var coas = G.coas({ compound: c, sort: 'purity' });
    var related = G.compounds().filter(function (x) { return x.category === c.category && x.slug !== c.slug; }).slice(0, 4);
    var html =
      '<div class="ob-ins">' +
      OB.pageHead({ flat: true, cls: 'ob-ins__hd', crumbs: [['Market', href('compounds')], [c.category, href('compounds', { cat: c.category })], [c.name]],
        eyebrow: '<span class="ob-sym ob-sym--lg">' + esc(s.sym) + '</span> ' + esc(c.category) + ' · ' + c.sizes.join(' / ') + ' vials',
        title: '<span data-luca="compound:' + esc(c.slug) + '">' + esc(c.name) + '</span>',
        lede: esc(c.description) + ' <span class="ob-ru-inline">For laboratory research use only.</span>',
        extra: '<div class="ob-quote" aria-label="Quote">' +
          '<div class="ob-quote__main"><p class="ob-k">Best ask</p><p class="ob-quote__px"><span class="ob-num">' + F.usd(c.min_price_mg) + '</span><small>/mg</small></p>' + OB.chg(s.chg, { label: '30d, illustrative' }) +
            (bestV ? '<p class="ob-quote__by">' + esc(best.size) + ' at ' + F.usd(best.price_vial) + ' from <a href="' + href('vendor', { slug: bestV.slug }) + '">' + esc(bestV.name) + '</a> ' + OB.scoreChip(bestV.grey_score, { bare: true }) + '</p>' : '') + '</div>' +
          '<dl class="ob-quote__k"><div><dt>Spread</dt><dd class="ob-num">' + F.usd(c.min_price_mg) + '–' + F.usd(c.max_price_mg).replace('$', '') + '</dd></div><div><dt>Average</dt><dd class="ob-num">' + F.mg(c.avg_price_mg) + '</dd></div>' +
          '<div><dt>Vendors</dt><dd class="ob-num">' + c.vendor_count + '</dd></div><div><dt>In stock</dt><dd class="ob-num">' + s.inStock + ' / ' + s.offers + '</dd></div>' +
          '<div><dt>Best purity</dt><dd class="ob-num">' + (s.purity ? F.pct(s.purity) : '—') + '</dd></div><div><dt>Lab reports</dt><dd class="ob-num">' + s.coaCount + '</dd></div></dl>' +
          '</div>' }) +
      '<section class="ob-wrap ob-ins__top">' +
        '<div class="ob-panel ob-dist rv"><div class="ob-panel__hd"><h2 class="ob-h4">Where the offers sit</h2><p class="ob-fine">Each mark is one vendor offer, by price per mg. Brighter = higher Grey Score.</p></div><div class="ob-dist__plot" role="img" aria-label="Distribution of ' + s.offers + ' offers from ' + F.usd(c.min_price_mg) + ' to ' + F.usd(c.max_price_mg) + ' per mg" data-luca-figure="scatter" data-luca-label="' + esc('Where the offers sit for ' + c.name + ': each dot is one vendor offer, by price per milligram, from ' + F.usd(c.min_price_mg) + ' to ' + F.usd(c.max_price_mg) + '. Brighter dots carry a higher Grey Score; hollow ones are out of stock.') + '"></div></div>' +
        '<form class="ob-panel ob-ticket rv" data-ticket data-luca-avoid><p class="ob-eyebrow">Trade ticket</p><h2 class="ob-h4">Make them compete</h2>' +
          '<fieldset class="ob-seg"><legend>Vial size</legend>' + c.sizes.map(function (z, i) { return '<label><input type="radio" name="tsize" value="' + esc(z) + '"' + (i === c.sizes.length - 1 ? ' checked' : '') + '><span>' + esc(z) + '</span></label>'; }).join('') + '</fieldset>' +
          '<div class="ob-ticket__q"><span>Vials</span>' + OB.qtyHTML(20, 'Vials of ' + c.name) + '</div>' +
          '<p class="ob-ticket__est">At best ask: <b class="ob-num" data-est>—</b></p>' +
          '<button type="submit" class="ob-btn ob-btn--gold ob-btn--block">' + I.gavel + ' Add to Bid List</button>' +
          '<p class="ob-fine">' + (tested ? 'Best tested: ' + esc(tested.vendor.name) + ', ' + F.pct(tested.purity) + ' verified. ' : '') + '<button type="button" class="ob-link" data-luca-ask="Which vendor has the best testing for ' + esc(c.name) + '?">Ask Luca</button></p>' +
        '</form>' +
      '</section>' +
      '<section class="ob-wrap ob-book-sec" aria-labelledby="h-book">' +
        '<header class="ob-book__hd"><div><p class="ob-eyebrow">Order book · asks</p><h2 class="ob-h3" id="h-book">Every offer, best first.</h2></div>' +
          '<div class="ob-book__ctl">' +
            '<fieldset class="ob-seg ob-seg--sm"><legend class="ob-sr">Size</legend>' + ['all'].concat(c.sizes).map(function (z) { return '<label><input type="radio" name="bsize" value="' + z + '"' + (st.size === z ? ' checked' : '') + '><span>' + (z === 'all' ? 'All sizes' : z) + '</span></label>'; }).join('') + '</fieldset>' +
            '<label class="ob-sel"><span class="ob-sr">Sort</span><select data-bsort><option value="price">Best price</option><option value="score">Grey Score</option><option value="purity">Purity</option><option value="ship">Fastest</option></select></label>' +
            '<label class="ob-sel"><span class="ob-sr">Minimum Grey Score</span><select data-bmin><option value="0">Any score</option><option value="5">5.0+</option><option value="6">6.0+</option><option value="6.5">6.5+</option></select></label>' +
            '<label class="ob-tog"><input type="checkbox" data-bstock' + (st.stock ? ' checked' : '') + '><span></span>In stock only</label>' +
          '</div></header>' +
        '<p class="ob-book__legend"><i aria-hidden="true"></i>Gold depth = how far each ask sits above the best ask.</p>' +
        (st.region || st.ww ? '<p class="ob-filtnote">Filtered: ' + (st.region ? 'vendors in ' + esc(st.region) : '') + (st.region && st.ww ? ' · ' : '') + (st.ww ? 'ships worldwide' : '') + ' <a href="' + href('compound', { slug: c.slug }) + '">Clear</a></p>' : '') +
        '<div class="ob-book" role="table" aria-label="Offers for ' + esc(c.name) + '"><div class="ob-book__h" role="row"><span role="columnheader">Lvl</span><span role="columnheader">Vendor</span><span role="columnheader">Grey Score</span><span role="columnheader">Size</span><span role="columnheader">Ask /mg</span><span role="columnheader">Per vial · MOQ</span><span role="columnheader">Lab report</span><span role="columnheader">Ships</span><span role="columnheader"><span class="ob-sr">Actions</span></span></div><div class="ob-book__b" role="rowgroup"></div></div>' +
        '<div class="ob-book__more" hidden><button type="button" class="ob-btn ob-btn--line" data-book-all></button></div>' +
      '</section>' +
      '<section class="ob-wrap ob-sec2" aria-labelledby="h-coa"><header class="ob-book__hd"><div><p class="ob-eyebrow">Lab reports</p><h2 class="ob-h3" id="h-coa">' + F.plural(coas.length, 'report') + ' on file.</h2><p class="ob-fine ob-book__sub">' + OB.COA_DEMO + '</p></div><a class="ob-link ob-link--arrow" href="' + href('coas', { compound: c.slug }) + '">Open in the COA library ' + I.arrow + '</a></header>' +
        (coas.length ? '<div class="ob-coagrid">' + coas.slice(0, 8).map(function (x) { return OB.coaCard(x); }).join('') + '</div>' : '<p class="ob-empty__t">No reports on file yet.</p>') +
      '</section>' +
      '<section class="ob-wrap ob-sec2 ob-pad-b" aria-labelledby="h-rel"><header class="ob-book__hd"><div><p class="ob-eyebrow">Same category</p><h2 class="ob-h3" id="h-rel">' + esc(c.category) + ' instruments</h2></div></header>' +
        '<div class="ob-relg">' + related.map(function (r) { var rs = OB.cstats(r); return '<a class="ob-rel" href="' + href('compound', { slug: r.slug }) + '" data-luca="compound:' + esc(r.slug) + '"><span class="ob-sym">' + esc(rs.sym) + '</span><b>' + esc(r.name) + '</b><span class="ob-num">' + F.mg(r.min_price_mg) + '</span>' + OB.viz.spark(rs.series, { w: 120, h: 30 }) + '</a>'; }).join('') + '</div>' +
      '</section></div>';

    return {
      title: c.name, html: html,
      mount: function (root) {
        var body = root.querySelector('.ob-book__b');
        root.querySelector('[data-bsort]').value = st.sort; root.querySelector('[data-bmin]').value = String(st.min);
        function draw(first) {
          var ls = G.listings({ compound: c, size: st.size === 'all' ? null : st.size, inStock: st.stock, minScore: st.min || null, region: st.region || null, worldwide: st.ww, sort: st.sort });
          if (!st.stock) ls.sort(function (a, b) { return (b.in_stock - a.in_stock); });
          var lo = Math.min.apply(null, ls.map(function (l) { return l.price_mg; }).concat([c.min_price_mg])), hi = Math.max.apply(null, ls.map(function (l) { return l.price_mg; }).concat([c.max_price_mg]));
          var topTested = tested ? tested.vendor.slug : null;
          body.innerHTML = ls.length ? ls.map(function (l, i) {
            var v = G.vendor(l.vendor_slug), coa = G.bestCoa(l), prem = (l.price_mg - c.min_price_mg) / c.min_price_mg * 100, depth = hi > lo ? 6 + 94 * (l.price_mg - lo) / (hi - lo) : 6;
            var isBest = l.price_mg === c.min_price_mg && l.in_stock;
            var tags = (isBest ? '<span class="ob-tag ob-tag--gold">Best ask</span>' : '') + (v.slug === topTested ? '<span class="ob-tag">Best tested</span>' : '') + (!l.in_stock ? '<span class="ob-tag ob-tag--q">Out of stock</span>' : '');
            return '<div class="ob-lv has-depth rv' + (l.in_stock ? '' : ' is-out') + (isBest ? ' is-best' : '') + '" role="row" style="--d:' + Math.min(i, 14) * 22 + 'ms;--depth:' + depth.toFixed(1) + '%" data-luca="listing:' + esc(l.id) + '" data-listing="' + esc(l.id) + '">' +
              '<span class="lv-n ob-num" role="cell">' + String(i + 1).padStart(2, '0') + '</span>' +
              '<span class="lv-v" role="cell"><a href="' + href('vendor', { slug: v.slug }) + '" data-luca="vendor:' + esc(v.slug) + '">' + esc(v.name) + '</a><small>' + esc(v.region) + (v.ships_worldwide ? ' · ships worldwide' : '') + '</small>' + (tags ? '<span class="lv-tags">' + tags + '</span>' : '') + '</span>' +
              '<span class="lv-s" role="cell">' + OB.scoreChip(v.grey_score) + '</span>' +
              '<span class="lv-z ob-num" role="cell">' + esc(l.size) + '</span>' +
              '<span class="lv-p" role="cell"><b class="ob-num">' + F.usd(l.price_mg) + '</b><small class="ob-num">' + (prem > 0.05 ? '+' + prem.toFixed(1) + '% vs best' : 'best') + '</small></span>' +
              '<span class="lv-u" role="cell"><span class="ob-num"><i class="lv-zm">' + esc(l.size) + ' · </i>' + F.usd(l.price_vial) + '</span><small>MOQ ' + l.moq_n + (l.moq_n === 1 ? ' vial' : ' vials') + '</small></span>' +
              '<span class="lv-c" role="cell">' + (coa ? '<span class="ob-coa-i ' + (coa.status === 'Verified' ? 'is-ok' : 'is-pend') + '"><b class="ob-num">' + F.pct(coa.purity) + '</b> ' + esc(coa.lab) + '<small>' + esc(coa.status) + (l.coa ? ' · ' + esc(l.coa) : '') + '</small></span>' : (l.coa ? '<span class="ob-coa-i is-dated"><b>COA</b> dated ' + esc(l.coa) + '<small>' + (l.under_review ? 'Under review' : 'Summary on request') + '</small></span>' : '<span class="ob-coa-i is-none">No lab report<small>Untested lot</small></span>')) + '</span>' +
              '<span class="lv-sh ob-num" role="cell">' + esc(l.ship) + '</span>' +
              '<span class="lv-a" role="cell">' + (l.in_stock ? OB.qtyHTML(Math.max(1, l.moq_n || 1), 'Vials of ' + l.compound + ' ' + l.size + ' from ' + l.vendor, 1) +
                '<button type="button" class="ob-btn ob-btn--sm ob-btn--line" data-act="lbid" aria-label="Add to Bid List: ' + esc(l.compound + ' ' + l.size) + '">' + I.gavel + '<span>Bid</span></button>' +
                '<button type="button" class="ob-btn ob-btn--sm ob-btn--gold" data-act="lcart" aria-label="Add to cart: ' + esc(l.compound + ' ' + l.size + ' from ' + l.vendor) + '">' + I.bag + '<span>Buy</span></button>' : '<span class="ob-fine">Restock pending</span>') + '</span>' +
              '</div>';
          }).join('') : '<div class="ob-empty ob-empty--inline"><p class="ob-empty__t">No offers match these filters.</p><p>Loosen the score or size filter, or include out-of-stock offers.</p></div>';
          fold(ls.length);
          OB.reveal(body);
          if (!first) OB.setQuery({ slug: c.slug, size: st.size !== 'all' ? st.size : '', sort: st.sort !== 'price' ? st.sort : '', minScore: st.min || '', inStock: st.stock ? '' : '0', region: st.region, worldwide: st.ww ? '1' : '' });
        }
        function fold(n) {   // phone: show the best 8, then "Show all N offers" (B-07)
          var book = root.querySelector('.ob-book'), more = root.querySelector('.ob-book__more');
          var all = showAll || book.getAttribute('data-all') === '1';
          book.classList.toggle('is-clip', !all && n > 8); more.hidden = all || n <= 8;
          more.querySelector('button').textContent = 'Show all ' + n + ' offers';
        }
        var showAll = false;
        ctx.listen(root.querySelector('[data-book-all]'), 'click', function () { showAll = true; OB.unfoldBook(root.querySelector('.ob-book')); });
        draw(true);
        ctx.listen(root, 'change', function (e) {
          var t = e.target;
          if (t.name === 'bsize') { st.size = t.value; draw(); }
          else if (t.hasAttribute('data-bsort')) { st.sort = t.value; draw(); }
          else if (t.hasAttribute('data-bmin')) { st.min = +t.value; draw(); }
          else if (t.hasAttribute('data-bstock')) { st.stock = t.checked; draw(); }
          else if (t.closest('[data-ticket]')) est();
        });
        // distribution plot
        var plot = root.querySelector('.ob-dist__plot'), all = G.listings({ compound: c });
        var bestDot = all.filter(function (l) { return l.in_stock; }).sort(function (a, b) { return a.price_mg - b.price_mg; })[0] || null;   // the best ask in stock
        var lo = c.min_price_mg, hi = c.max_price_mg, pad = (hi - lo) * 0.06 || 1;
        var ticks = [lo, lo + (hi - lo) / 3, lo + 2 * (hi - lo) / 3, hi];
        plot.innerHTML = '<div class="ob-dist__axis">' + ticks.map(function (t) { return '<span style="left:' + ((t - lo + pad) / (hi - lo + 2 * pad) * 100).toFixed(2) + '%">' + F.usd(t) + '</span>'; }).join('') + '</div>' +
          '<div class="ob-dist__band" style="left:' + (pad / (hi - lo + 2 * pad) * 100).toFixed(2) + '%;right:' + (pad / (hi - lo + 2 * pad) * 100).toFixed(2) + '%"></div>' +
          '<div class="ob-dist__avg" style="left:' + ((c.avg_price_mg - lo + pad) / (hi - lo + 2 * pad) * 100).toFixed(2) + '%"><span>avg ' + F.usd(c.avg_price_mg) + '</span></div>' +
          all.map(function (l, i) {
            var v = G.vendor(l.vendor_slug), x = (l.price_mg - lo + pad) / (hi - lo + 2 * pad) * 100, y = 18 + (OB.seeded(l.id)() * 64), a = 0.25 + 0.75 * Math.max(0, (v.grey_score - 2.5) / 4.5);
            return '<a class="ob-dist__d' + (l.in_stock ? '' : ' is-out') + '"' + (l === bestDot ? ' data-luca-hot' : '') + ' data-v="' + esc(v.slug) + '" href="' + href('vendor', { slug: v.slug }) + '" style="left:' + x.toFixed(2) + '%;top:' + y.toFixed(1) + '%;--a:' + a.toFixed(2) + ';--i:' + i + '" aria-label="' + esc(v.name + ', ' + l.size + ', ' + F.mg(l.price_mg) + ', Grey Score ' + F.score(v.grey_score)) + '"><span class="ob-dist__tip">' + esc(v.name) + '<br><b>' + F.mg(l.price_mg) + '</b> · ' + esc(l.size) + ' · ' + F.score(v.grey_score) + '</span></a>';
          }).join('');
        /* a synthetic hover (Luca) cannot trigger :hover, so dots also light by class; spotlight('scatter', vendor) lights one */
        ['mouseover', 'mouseout'].forEach(function (t) {
          ctx.listen(plot, t, function (e) { var d = e.target.closest('.ob-dist__d'); if (d && !(e.relatedTarget && d.contains(e.relatedTarget))) d.classList.toggle('is-lit', t === 'mouseover'); });
        });
        ctx.spot('scatter', function (item) {
          var dots = Array.prototype.slice.call(plot.querySelectorAll('.ob-dist__d')); dots.forEach(function (d) { d.classList.remove('is-lit'); });
          if (item === false) return null;
          var q = item == null ? null : String(item).toLowerCase().trim(), d = q == null ? plot.querySelector('[data-luca-hot]') : dots.filter(function (x) { var v = G.vendor(x.getAttribute('data-v')); return x.getAttribute('data-v') === q || (v && v.name.toLowerCase().indexOf(q) === 0); }).sort(function (a, b) { return a.classList.contains('is-out') - b.classList.contains('is-out'); })[0];
          if (d) d.classList.add('is-lit'); return d || null;
        });
        // ticket
        var tk = root.querySelector('[data-ticket]');
        function est() {
          var sz = (tk.querySelector('input[name=tsize]:checked') || {}).value, q = OB.qtyOf(tk), ch = G.cheapest(c, sz);
          tk.querySelector('[data-est]').textContent = ch ? F.usd(ch.price_vial * q) + ' · ' + esc(ch.vendor) : 'No stock in ' + sz;
        }
        est();
        ctx.listen(tk, 'input', est);
        ctx.listen(tk, 'submit', function (e) { e.preventDefault(); var sz = (tk.querySelector('input[name=tsize]:checked') || {}).value; OB.addBid(c.name, sz, OB.qtyOf(tk)); });
      }
    };
  };

  OB.coaCard = function (x) {
    var v = G.vendor(x.vendor);
    return '<button type="button" class="ob-coa rv" data-coa="' + esc(x.batch) + '"><span class="ob-coa__p ob-num">' + F.pct(x.purity) + '</span><span class="ob-coa__bar"><i style="width:' + Math.max(4, (x.purity - 97) / 3 * 100).toFixed(1) + '%"></i></span>' +
      '<span class="ob-coa__m"><b>' + esc(x.compound) + '</b><small>' + esc(x.vendor) + '</small></span><span class="ob-coa__l"><span class="ob-num">' + esc(x.batch) + '</span><small>' + esc(x.lab) + '</small></span>' +
      '<span class="ob-st ' + (x.status === 'Verified' ? 'is-ok' : 'is-pend') + '">' + esc(x.status) + '</span>' + (v ? '' : '') + '</button>';
  };
})();

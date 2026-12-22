/* The Grey · Option C "Storefront": shop pages (home, compounds, compound, vendors, vendor, coas). */
(function () {
  'use strict';
  var G = window.Grey, GS = window.GS, F = G.fmt, esc = F.esc, IC = GS.icon, $ = GS.$, $$ = GS.$$;
  var D = G.data;

  GS.setParams = function (params) {
    var c = GS.current();
    history.replaceState(null, '', GS.href(c.route, params));
    GS.refresh();
  };
  function cleanParams(p) { var o = {}; Object.keys(p).forEach(function (k) { if (p[k] != null && p[k] !== '' && p[k] !== false && p[k] !== 'false') o[k] = p[k]; }); return o; }

  /* ====================== HOME ====================== */
  var heroTimer = null;
  GS.act('search-go', function (el) {
    var i = el.closest('[data-search-host]').querySelector('input');
    var q = i.value.trim(); if (!q) { i.focus(); return; }
    var c = G.findCompound(q); GS.go(c ? 'compound' : 'compounds', c ? { slug: c.slug } : { q: q });
  });
  function heroCoas() {
    return D.coas.filter(function (c) { return c.status === 'Verified' && c.purity >= 99.3; }).slice(0, 14);
  }
  GS.route('home', {
    title: 'Research compounds with a lab report on every listing',
    render: function () {
      var reta = G.compound('retatrutide'), bpc = G.compound('bpc-157'), ghk = G.compound('ghk-cu');
      var nV = G.vendors().length, nL = G.listings().length, nC = D.coas.length, nVer = D.coas.filter(function (c) { return c.status === 'Verified'; }).length;
      var first = heroCoas()[0];
      var trending = (D.trending_searches || []).map(function (n) { var c = G.compound(n); return c ? '<a href="#/compound/' + esc(c.slug) + '" data-luca="compound:' + esc(c.slug) + '">' + esc(n) + '</a>' : ''; }).join('');
      // ticker: bids won (the public ledger: vendor, items, total, savings, never the buyer) + fresh COAs
      var tick = G.wins.feed({ limit: 10 }).map(function (w) {
        var it = w.items[0], more = w.items.length - 1;
        return '<span><i class="b"></i><b>Won</b> ' + it.qty + ' \u00d7 ' + esc(it.compound) + ' ' + esc(GS.sizeLabel(it.size)).replace(' ', '') + (more ? ' + ' + more + ' more' : '') + ' · ' + esc(w.vendorName) + ' · ' + F.usd0(w.total) + (w.savedPct > 0 ? ' · saved ' + Math.round(w.savedPct) + '%' : '') + '</span>';
      });
      var tc = D.coas.filter(function (c) { return c.status === 'Verified'; }).slice(20, 30).map(function (c) { return '<span><i></i><b>COA verified</b> ' + esc(c.compound) + ' ' + F.pct(c.purity) + ' · ' + esc(c.vendor) + ' · ' + esc(c.lab) + '</span>'; });
      var mix = []; for (var i = 0; i < Math.max(tick.length, tc.length); i++) { if (tick[i]) mix.push(tick[i]); if (tc[i]) mix.push(tc[i]); }
      var popular = G.compounds().slice().sort(function (a, b) { return b.listing_count - a.listing_count; }).slice(0, 8);
      var top = G.rankedVendors('score').slice(0, 3);
      var latest = D.coas.filter(function (c) { return c.status === 'Verified'; }).sort(function (a, b) { return b.purity - a.purity; }).slice(0, 6);
      var cats = GS.CATS.map(function (k) { var n = G.compounds().filter(function (c) { return c.category === k; }).length; return '<a class="pill" href="#/compounds?cat=' + encodeURIComponent(k) + '"><span class="dot" style="background:' + GS.catColor(k).band + '"></span>' + esc(k) + ' <small>' + n + '</small></a>'; }).join('');

      return '' +
      '<section class="hero"><div class="wrap">' +
        '<div>' +
          '<div class="kicker">Research compounds · a lab report on every listing</div>' +
          '<h1>Every vendor\u2019s price. Every lab report. <em>One cart.</em></h1>' +
          '<p class="lead">Compare ' + nV + ' vetted vendors compound by compound, open the third-party COA behind any listing, and check out once, even when your cart spans five vendors.</p>' +
          '<div class="bigsearch" data-search-host>' + IC.search + '<input type="search" data-search data-luca="search" placeholder="Search a compound or vendor" aria-label="Search compounds and vendors" autocomplete="off"><button type="button" class="btn pri sm go" data-act="search-go" aria-label="Search"><span>Search</span>' + IC.arrow + '</button></div>' +
          '<div class="trending"><span>Trending</span>' + trending + '</div>' +
          '<div class="cta"><a class="btn pri" href="#/compounds">Shop by compound ' + IC.arrow + '</a><a class="btn ghost" href="#/coas">See every lab report</a></div>' +
        '</div>' +
        '<div class="hero-art" aria-label="Featured compounds">' +
          '<div class="v float">' + GS.vial(bpc, '10mg') + '</div><div class="v float d2">' + GS.vial(reta, '10mg') + '</div><div class="v float d3">' + GS.vial(ghk, '5mg') + '</div>' +
          '<div class="hero-stat"><b class="tnum" data-count-to="' + nL + '">' + nL + '</b>listings · ' + nC + ' lab reports</div>' +
          '<button type="button" class="hero-coa" data-act="coa" data-coa="' + D.coas.indexOf(first) + '" aria-live="polite" style="text-align:left;cursor:pointer;font:inherit"><span class="seal">' + IC.shield + '</span><span class="t"><b>' + esc(first.compound) + ' · ' + esc(first.vendor) + '</b><span>HPLC ' + F.pct(first.purity) + ' · ' + esc(first.lab) + ' · ' + esc(first.batch) + '</span></span><span class="chip ok">' + IC.check + ' Verified</span></button>' +
        '</div>' +
      '</div></section>' +

      '<div class="ticker" aria-label="Market activity"><div class="track">' + mix.join('') + mix.join('') + '</div></div>' +

      '<section class="blk"><div class="wrap"><div class="trust">' +
        '<div class="rv">' + IC.shield + '<b>A lab report on every listing</b><span>Purity, testing lab, lot and month next to every price. ' + nVer + ' of ' + nC + ' reports verified.</span></div>' +
        '<div class="rv">' + IC.cart + '<b>One cart, many vendors</b><span>Mix vendors freely. Checkout splits it into one order per vendor.</span></div>' +
        '<div class="rv">' + IC.lock + '<b>Research-use checkout</b><span>Organisation and attestation on every order. No card details, ever.</span></div>' +
        '<div class="rv">' + IC.doc + '<b>Plain-English policies</b><span>Shipping, disputes, research use and privacy on one page each.</span></div>' +
      '</div></div></section>' +

      '<section class="blk" style="padding-top:8px"><div class="wrap">' +
        '<div class="sec-h"><div><div class="kicker">Catalog</div><h2 style="margin-top:6px">Shop by compound</h2><p>Every vendor\u2019s offer for a compound on one page, priced per mg so vial sizes compare fairly.</p></div><a class="more" href="#/compounds">All ' + G.compounds().length + ' compounds</a></div>' +
        '<div class="pill-row" style="margin-bottom:16px" aria-label="Categories">' + cats + '</div>' +
        '<div class="cgrid">' + popular.map(function (c) { return GS.compoundCard(c); }).join('') + '</div>' +
      '</div></section>' +

      '<section class="blk"><div class="wrap"><div class="ask rv" aria-labelledby="ask-h">' +
        '<div class="glow" aria-hidden="true"></div>' +
        '<span class="spark" style="left:62%;top:18%" aria-hidden="true"></span><span class="spark" style="left:88%;top:62%;animation-delay:-1s" aria-hidden="true"></span><span class="spark" style="left:47%;top:80%;animation-delay:-2s" aria-hidden="true"></span>' +
        '<div style="position:relative">' +
          '<div class="who">' + GS.faceSlot('lg') + '<div><div class="k">Ask Luca · your personal shopper</div><h2 id="ask-h">Tell Luca what you need. He\u2019ll do the comparing.</h2></div></div>' +
          '<p class="lead">Luca knows every listing, price and lab report on The Grey. He builds carts and Bid Lists, tells you who has the best testing, and sends your list to the vendors who can fill all of it.</p>' +
          '<form data-form="ask" role="search" aria-label="Ask Luca"><input name="q" placeholder="e.g. Cheapest verified BPC-157 that ships to Canada" aria-label="Ask Luca a question" autocomplete="off"><button class="btn light" type="submit">Ask</button></form>' +
          '<div class="fine"><span><i></i>Live listings and prices</span><span><i></i>Every answer shows its sources</span><span><i></i>Research use only</span></div>' +
        '</div>' +
        '<div class="qs"><div class="k">Try asking</div>' +
          ['Who sells Retatrutide for the least per mg?', 'Which vendor has the best-tested BPC-157?', 'Build me a Bid List: 20 Tirzepatide 10mg and 10 BPC-157 10mg', 'Which vendors ship worldwide with a Grey Score above 6?'].map(function (q) { return '<button type="button" data-luca-ask="' + esc(q) + '">' + esc(q) + IC.arrow + '</button>'; }).join('') +
        '</div>' +
      '</div></div></section>' +

      '<section class="blk"><div class="wrap"><div class="lane rv">' +
        '<div><div class="kicker">Wholesale lane</div><h2 style="margin-top:8px">Buying 50+ vials? Post a Bid List and let vendors compete.</h2><p>One list, up to 20 compounds. It goes to every vendor who stocks all of it, and each has 24 hours to send its own offer. You never name a price. Accept any offer the moment it lands, or decline to ask for a better one.</p>' +
          '<div class="formacts" style="margin-top:18px"><button type="button" class="btn pri" data-act="bidlist-open">Start a Bid List</button><a class="btn ghost" href="#/bids-won">Live bids</a></div></div>' +
        '<div class="steps4"><div><b>Build your list</b><span>Compounds, vial sizes and quantities. Or send your cart from checkout.</span></div><div><b>Every vendor who stocks it</b><span>Each one gets 24 hours and sets its own offer, never above its listed prices.</span></div><div><b>Offers land side by side</b><span>Price, % off or free shipping, with savings and Grey Score.</span></div><div><b>Accept any time</b><span>Or decline for a better offer. Nobody won? Buy at full price or send it again.</span></div></div>' +
      '</div></div></section>' +

      '<section class="blk"><div class="wrap">' +
        '<div class="sec-h"><div><div class="kicker">Vendors</div><h2 style="margin-top:6px">Highest Grey Scores right now</h2><p>Six dimensions, built from testing, COA freshness, lab diversity, pricing, fulfilment and responsiveness.</p></div><a class="more" href="#/vendors">All ' + nV + ' vendors</a></div>' +
        '<div class="vgrid">' + top.map(GS.vendorCard).join('') + '</div>' +
      '</div></section>' +

      '<section class="blk"><div class="wrap"><div class="two even">' +
        '<div class="panel rv"><div class="kicker">How ordering works</div><h2 style="margin:8px 0 14px;font-size:22px">Four steps, no surprises</h2><ol class="tl">' +
          tl(1, 'Pick an offer', 'Compare vendors on one page. The lab report sits next to the price.') +
          tl(1, 'Tell us who the research is for', 'Organisation, name, email and country.') +
          tl(1, 'Sign the research-use attestation', 'Required on every order and saved with it.') +
          tl(1, 'Get one order number per vendor', 'Each vendor confirms, arranges payment with you directly and ships with tracking.') +
        '</ol></div>' +
        '<div class="panel rv"><div class="sec-h" style="margin-bottom:8px"><div><div class="kicker">Lab-report library</div><h2 style="margin-top:8px;font-size:22px">Highest purity on file</h2></div><a class="more" href="#/coas">All ' + nC + '</a></div>' +
          '<div style="display:grid">' + latest.map(function (c) {
            return '<button type="button" data-act="coa" data-coa="' + D.coas.indexOf(c) + '" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 12px;text-align:left;border:0;border-top:1px solid var(--line);background:none;padding:11px 0;font:inherit"><b style="font-size:14.5px">' + esc(c.compound) + ' <span class="muted" style="font-weight:500">· ' + esc(c.vendor) + '</span></b><span class="purity" style="grid-row:1/3;grid-column:2">' + GS.purityBar(c.purity) + F.pct(c.purity) + '</span><span class="tiny">' + esc(c.lab) + ' · ' + esc(c.batch) + '</span></button>';
          }).join('') + '</div>' +
        '</div>' +
      '</div></div></section>';
      function tl(done, b, s) { return '<li class="done"><i class="dot">' + IC.check + '</i><div><b>' + b + '</b><span>' + s + '</span></div></li>'; }
    },
    mount: function (root) {
      GS.wireSearch(root);
      var list = heroCoas(), i = 0, card = $('.hero-coa', root);
      if (!card || GS.reduced) return;
      heroTimer = setInterval(function () {
        if (document.hidden) return;
        var t = card.querySelector('.t'); t.classList.add('out');
        setTimeout(function () {
          i = (i + 1) % list.length; var c = list[i];
          t.innerHTML = '<b>' + esc(c.compound) + ' · ' + esc(c.vendor) + '</b><span>HPLC ' + F.pct(c.purity) + ' · ' + esc(c.lab) + ' · ' + esc(c.batch) + '</span>';
          card.setAttribute('data-coa', D.coas.indexOf(c)); t.classList.remove('out');
        }, 360);
      }, 3400);
    },
    unmount: function () { clearInterval(heroTimer); heroTimer = null; }
  });

  /* ====================== COMPOUNDS (catalog) ====================== */
  var CSORT = { offers: 'Most offers', price: 'Lowest $/mg', purity: 'Best purity on file', rising: 'Rising interest', name: 'A to Z' };
  function filterCompounds(p) {
    var q = (p.q || '').trim().toLowerCase(), list = G.compounds().slice();
    if (p.cat) list = list.filter(function (c) { return c.category === p.cat; });
    if (q) {
      var hit = G.findCompounds(q).map(function (f) { return f.compound; });
      list = list.filter(function (c) { return hit.indexOf(c) >= 0 || c.name.toLowerCase().indexOf(q) >= 0 || c.category.toLowerCase().indexOf(q) >= 0 || (c.aliases || []).some(function (a) { return a.toLowerCase().indexOf(q) === 0; }); });
    }
    var s = p.sort || 'offers';
    var st = {}; list.forEach(function (c) { st[c.slug] = GS.cstats(c); });
    list.sort({
      offers: function (a, b) { return st[b.slug].all.length - st[a.slug].all.length; },
      price: function (a, b) { return st[a.slug].min - st[b.slug].min; },
      purity: function (a, b) { return (st[b.slug].best || 0) - (st[a.slug].best || 0); },
      rising: function (a, b) { return (b.trend || 0) - (a.trend || 0) || st[b.slug].all.length - st[a.slug].all.length; },
      name: function (a, b) { return a.name.localeCompare(b.name); }
    }[s] || function () { return 0; });
    return list;
  }
  GS.route('compounds', {
    title: 'Shop by compound',
    render: function (p) {
      var all = G.compounds();
      var pills = '<button type="button" class="pill" aria-pressed="' + (!p.cat) + '" data-cat="">All <small>' + all.length + '</small></button>' + GS.CATS.map(function (k) {
        var n = all.filter(function (c) { return c.category === k; }).length;
        return '<button type="button" class="pill" aria-pressed="' + (p.cat === k) + '" data-cat="' + esc(k) + '"><span class="dot" style="background:' + GS.catColor(k).band + '"></span>' + esc(k) + ' <small>' + n + '</small></button>';
      }).join('');
      return '<div class="wrap"><div class="page-h"><div class="kicker">Catalog</div><h1>Shop by compound</h1><p class="lead">' + all.length + ' research compounds from ' + G.vendors().length + ' vendors. Pick one to see every vendor\u2019s offer side by side, each with its lab report. Prices are per mg so 5 mg and 10 mg vials compare fairly.</p></div>' +
        '<div class="toolbar"><div class="tb-row"><div class="field">' + IC.search + '<input type="search" data-cq value="' + esc(p.q || '') + '" placeholder="Filter compounds (aliases work: reta, tirz, bpc, mt2)" aria-label="Filter compounds"></div>' +
        '<label class="sr" for="csort">Sort compounds</label><select class="sel" id="csort" data-csort>' + Object.keys(CSORT).map(function (k) { return '<option value="' + k + '"' + ((p.sort || 'offers') === k ? ' selected' : '') + '>' + CSORT[k] + '</option>'; }).join('') + '</select></div>' +
        '<div class="pill-row" role="group" aria-label="Category">' + pills + '</div></div>' +
        '<p class="count-line" data-ccount aria-live="polite"></p><div class="cgrid" data-cgrid style="margin-top:10px"></div>' +
        '<div class="lane" style="margin-top:34px"><div><div class="kicker">Wholesale lane</div><h2 style="margin-top:8px;font-size:clamp(22px,3vw,30px)">Buying 50+ vials? Post a Bid List.</h2><p>Put several compounds on one list. Every vendor who stocks all of it gets 24 hours to send its best offer. You never name a price.</p></div><div class="formacts" style="align-self:center"><button type="button" class="btn pri" data-act="bidlist-open">Open my Bid List</button><a class="btn ghost" href="#/bidding">How bidding works</a></div></div>' +
        '</div>';
    },
    mount: function (root, p) {
      var state = { q: p.q || '', cat: p.cat || '', sort: p.sort || 'offers' };
      var grid = $('[data-cgrid]', root), count = $('[data-ccount]', root);
      function paint() {
        var list = filterCompounds(state);
        count.textContent = GS.plural(list.length, 'compound') + (state.cat ? ' in ' + state.cat : '') + (state.q ? ' matching \u201c' + state.q + '\u201d' : '');
        grid.innerHTML = list.length ? list.map(function (c) { return GS.compoundCard(c); }).join('') : GS.brandName(state.q)
          ? '<div class="empty" style="grid-column:1/-1"><div class="ill">' + IC.info + '</div><b>Brand-name medicines are not listed on The Grey</b><p class="small">The Grey lists research compounds from independent vendors, for laboratory use only. They are not the approved products and are not offered as alternatives to them.</p><div class="formacts"><button type="button" class="btn ghost sm" data-clear>Clear search</button></div></div>'
          : '<div class="empty" style="grid-column:1/-1"><div class="ill">' + IC.search + '</div><b>No compound matches \u201c' + esc(state.q) + '\u201d</b><p class="small">Check the spelling, try fewer letters, or ask Luca.</p><div class="formacts"><button type="button" class="btn ghost sm" data-clear>Clear filters</button><button type="button" class="btn pri sm" data-luca-ask="Do you list ' + esc(state.q) + '?">Ask Luca</button></div></div>';
        GS.enhance(grid);
        history.replaceState(null, '', GS.href('compounds', cleanParams({ q: state.q, cat: state.cat, sort: state.sort === 'offers' ? '' : state.sort })));
        GS.current().params = cleanParams(state); window.GreyPage.params = GS.current().params;
      }
      $('[data-cq]', root).addEventListener('input', function (e) { state.q = e.target.value; paint(); });
      $('[data-csort]', root).addEventListener('change', function (e) { state.sort = e.target.value; paint(); });
      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-cat]');
        if (b) { state.cat = b.getAttribute('data-cat'); $$('[data-cat]', root).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); paint(); }
        if (e.target.closest('[data-clear]')) { state = { q: '', cat: '', sort: 'offers' }; $('[data-cq]', root).value = ''; $$('[data-cat]', root).forEach(function (x) { x.setAttribute('aria-pressed', String(!x.getAttribute('data-cat'))); }); paint(); }
      });
      paint();
    }
  });

  /* ====================== COMPOUND ====================== */
  var SORTS = [['price', 'Best price'], ['tested', 'Best tested'], ['fastest', 'Fastest'], ['score', 'Grey Score']];
  GS.route('compound', {
    title: function (p) { var c = G.compound(p.slug); return c ? c.name + ' · every vendor\u2019s offer' : 'Compound'; },
    render: function (p) {
      var c = G.compound(p.slug);
      if (!c) return notFound('That compound isn\u2019t listed', 'It may be spelled differently. Search the catalog or ask Luca.');
      var size = (p.size && c.sizes.map(function (s) { return s.toLowerCase(); }).indexOf(p.size.toLowerCase()) >= 0) ? p.size.toLowerCase() : null;
      var bySize = {}; c.sizes.forEach(function (s) { bySize[s.toLowerCase()] = G.listings({ compound: c.slug, size: s }); });
      if (!size) size = bySize['10mg'] && bySize['10mg'].length >= (bySize['5mg'] || []).length ? '10mg' : c.sizes[0].toLowerCase();
      var col = GS.cat(c), st = GS.cstats(c), sort = p.sort || 'price';
      var all = bySize[size] || [];
      var list = all.filter(function (l) {
        var v = G.vendor(l.vendor_slug);
        if (p.inStock === '1' && !l.in_stock) return false;
        if (p.worldwide === '1' || p.worldwide === 'true') { if (!v.ships_worldwide) return false; }
        if (p.minScore && v.grey_score < +p.minScore) return false;
        if (p.region && v.region !== p.region) return false;
        return true;
      });
      list = GS.sortOffers(list, sort);
      var pk = GS.picks(c, size), pick = pk && pk.value;
      var inS = all.filter(function (l) { return l.in_stock; });
      var minV = inS.length ? Math.min.apply(null, inS.map(function (l) { return l.price_vial; })) : null;
      var sizeBtns = c.sizes.map(function (s) {
        var L = bySize[s.toLowerCase()] || [], I2 = L.filter(function (l) { return l.in_stock; });
        var mn = I2.length ? Math.min.apply(null, I2.map(function (l) { return l.price_vial; })) : null;
        return '<button type="button" data-size="' + esc(s.toLowerCase()) + '" aria-pressed="' + (s.toLowerCase() === size) + '"><b>' + esc(GS.sizeLabel(s)) + '</b><span class="tnum">' + (mn ? 'from ' + F.usd(mn) + ' · ' : '') + GS.plural(L.length, 'offer') + '</span></button>';
      }).join('');
      var pickHtml = '';
      if (pick) {
        var lab = GS.labLine(pick.coa), tl = pk.tested, tLab = GS.labLine(tl.coa), floor = F.score(pk.floor);
        var why = (pick.over <= 0 ? 'The lowest price per mg here' : F.mg(pick.listing.price_mg) + ', ' + pick.over + '% above the lowest price per mg here') +
          ', a Grey Score of ' + F.score(pick.vendor.grey_score) + ' and ' + lab.txt + '.';
        var rule = (pk.floorOK ? 'Best value weighs price per mg (65%) against Grey Score (35%) across ' + GS.plural(pk.ok, 'in-stock vendor') + ' at Grey Score ' + floor + '+' + (pk.skipped ? '; ' + GS.plural(pk.skipped, 'vendor') + ' under ' + floor + ' skipped' : '') : 'No in-stock vendor here scores ' + floor + '+, so this is the best value among the ' + GS.plural(pk.n, 'vendor') + ' who stock it') +
          (pk.country ? '. Only vendors that ship to ' + pk.country + '.' : '.') +
          (pick.passed ? ' ' + pick.passed.vendor.name + ' scores higher on value (' + F.mg(pick.passed.listing.price_mg) + ', Grey Score ' + F.score(pick.passed.vendor.grey_score) + ') but has no lab report on file, so it isn\u2019t the pick.' : '');
        var testedHtml = pk.same
          ? '<div class="alsot">' + IC.shield + '<span><b>Also the best tested here.</b> ' + (tl.purity ? 'Highest verified purity on file for this size.' : 'No verified report for this size yet; this is the strongest record on file.') + '</span></div>'
          : '<div class="alsot" data-luca="listing:' + esc(tl.listing.id) + '">' + IC.shield + '<span><b>Best tested: ' + esc(tl.vendor.name) + '</b> · ' + (tl.purity ? 'verified ' + F.pct(tl.purity) + (tl.coa.lab ? ' from ' + esc(tl.coa.lab) : '') : esc(tLab.txt)) + ' · ' + F.mg(tl.listing.price_mg) + '</span><button type="button" class="lnk" data-act="cart-add" data-id="' + esc(tl.listing.id) + '">Add to cart</button></div>';
        pickHtml = '<div class="pick" data-qty-scope data-luca="listing:' + esc(pick.listing.id) + '"><div class="k">' + GS.faceSlot('sm') + '<span>Luca\u2019s pick · Best value · ' + esc(GS.sizeLabel(size)) + '</span></div>' +
          '<h3>' + esc(pick.vendor.name) + '</h3><p>' + esc(why) + '</p><p class="rule">' + esc(rule) + '</p>' +
          '<div class="nums"><div><b>' + F.mg(pick.listing.price_mg) + '</b>' + F.usd(pick.listing.price_vial) + ' per vial</div><div><b>' + F.score(pick.vendor.grey_score) + '</b>Grey Score</div><div><b>' + lab.big + '</b>' + lab.small + '</div><div><b>' + GS.daysLabel(GS.days(pick.listing)) + '</b>to ship</div></div>' +
          testedHtml +
          '<div class="acts">' + GS.qty(GS.moq(pick.listing), GS.moq(pick.listing), 'Quantity for Luca\u2019s pick') + '<button type="button" class="btn light sm" data-act="cart-add" data-id="' + esc(pick.listing.id) + '">Add to cart</button><button type="button" class="btn ghost sm" data-act="bid-add" data-c="' + esc(c.name) + '" data-s="' + esc(size) + '">Add to Bid List</button><button type="button" class="btn ghost sm" data-luca-ask="Who\u2019s best for ' + esc(c.name) + ' ' + esc(size) + '?">Ask Luca why</button></div></div>';
      }
      var seg = '<div class="seg" role="group" aria-label="Sort offers">' + SORTS.map(function (s) { return '<button type="button" data-sort="' + s[0] + '" aria-pressed="' + (sort === s[0]) + '">' + s[1] + '</button>'; }).join('') + '</div>';
      var tools = '<div class="offer-tools">' + seg +
        '<label class="toggle"><input type="checkbox" data-f="inStock"' + (p.inStock === '1' ? ' checked' : '') + '> In stock only</label>' +
        '<label class="toggle"><input type="checkbox" data-f="worldwide"' + (p.worldwide === '1' || p.worldwide === 'true' ? ' checked' : '') + '> Ships worldwide</label>' +
        '<label class="sr" for="minsc">Minimum Grey Score</label><select class="sel" id="minsc" data-f="minScore"><option value="">Any Grey Score</option>' + [5, 5.5, 6, 6.5].map(function (n) { return '<option value="' + n + '"' + (+p.minScore === n ? ' selected' : '') + '>Grey Score ' + n + '+</option>'; }).join('') + '</select>' +
        (p.region ? '<span class="chip brass">Vendors in ' + esc(p.region) + ' <button type="button" data-f-clear="region" aria-label="Clear region filter" style="border:0;background:none;padding:0 0 0 4px;font-weight:700">\u00d7</button></span>' : '') + '</div>';
      var rows = list.map(function (l) { return GS.offerRow(l, { pick: pick && l.id === pick.listing.id, tested: pk && !pk.same && l.id === pk.tested.listing.id }); }).join('');
      var related = G.compounds().filter(function (x) { return x.category === c.category && x.slug !== c.slug; }).slice(0, 4);
      return '<div class="wrap">' +
        '<nav class="crumbs" aria-label="Breadcrumb"><a href="#/compounds">Shop</a><span>/</span><a href="#/compounds?cat=' + encodeURIComponent(c.category) + '">' + esc(c.category) + '</a><span>/</span><span aria-current="page">' + esc(c.name) + '</span></nav>' +
        '<div class="pdp">' +
          '<div><div class="gallery" style="--tint:' + col.soft + '" data-luca="compound:' + esc(c.slug) + '">' + GS.vial(c, size) + '<div class="g-note"><span>Illustrative vial render</span><span>Each vendor\u2019s own label differs</span></div></div></div>' +
          '<div>' +
            '<div class="kicker" style="color:' + col.ink + '">' + esc(c.category) + (c.trend ? ' · <span style="color:var(--ok)">+' + c.trend + '% interest this month</span>' : '') + '</div>' +
            '<h1>' + esc(c.name) + '</h1><p class="sub">' + esc(c.description) + '</p>' +
            '<div class="stats"><div><b class="tnum">' + F.mg(st.min) + '</b><span>lowest price per mg</span></div><div><b class="tnum">' + st.inStock.length + '<span style="font-size:14px;color:var(--ink-3)">/' + st.all.length + '</span></b><span>offers in stock</span></div><div><b class="tnum">' + st.coas.length + '</b><span>lab reports on file</span></div><div><b class="tnum">' + (st.best ? F.pct(st.best) : '—') + '</b><span>best purity on file</span></div></div>' +
            '<div class="sizes" role="group" aria-label="Vial size">' + sizeBtns + '</div>' +
            '<div class="ruo">' + IC.info + '<span><b>For laboratory research use only.</b> Not for human or veterinary use. Checkout asks for your organisation and a research-use attestation.</span></div>' +
            pickHtml +
          '</div>' +
        '</div>' +
        '<section class="offers" aria-labelledby="offers-h"><div class="offers-h"><div><h2 id="offers-h">Every vendor\u2019s offer · ' + esc(GS.sizeLabel(size)) + '</h2><p class="small muted" style="margin-top:4px">' + GS.plural(list.length, 'offer') + (list.length !== all.length ? ' of ' + all.length : '') + (minV ? ' · from ' + F.usd(minV) + ' a vial' : '') + ' · the lab report for each listing is in its row.</p></div>' +
          '<button type="button" class="btn ghost sm" data-act="bid-add" data-c="' + esc(c.name) + '" data-s="' + esc(size) + '" data-q="20">' + IC.listplus + ' Bulk? Add 20 to Bid List</button></div>' +
          tools + (rows ? GS.offerTable(rows) : '<div class="empty"><div class="ill">' + IC.search + '</div><b>No offers match these filters</b><p class="small">Loosen the Grey Score or shipping filter to see more vendors.</p><button type="button" class="btn ghost sm" data-f-reset>Reset filters</button></div>') +
          '<p class="tiny" style="margin-top:10px">Prices are the vendors\u2019 listing prices. Each COA covers one lot; ask the vendor if the lot you receive differs.</p>' +
        '</section>' +
        (related.length ? '<section class="blk"><div class="sec-h"><h2>More in ' + esc(c.category) + '</h2><a class="more" href="#/compounds?cat=' + encodeURIComponent(c.category) + '">See all</a></div><div class="cgrid">' + related.map(function (x) { return GS.compoundCard(x); }).join('') + '</div></section>' : '') +
        '</div>';
    },
    mount: function (root, p) {
      var base = function () { return Object.assign({}, GS.current().params); };
      root.addEventListener('click', function (e) {
        var s = e.target.closest('[data-size]'); if (s) { var q = base(); q.size = s.getAttribute('data-size'); GS.setParams(cleanParams(q)); return; }
        var so = e.target.closest('[data-sort]'); if (so) { var q2 = base(); q2.sort = so.getAttribute('data-sort'); GS.setParams(cleanParams(q2)); return; }
        var fc = e.target.closest('[data-f-clear]'); if (fc) { var q3 = base(); delete q3[fc.getAttribute('data-f-clear')]; GS.setParams(cleanParams(q3)); return; }
        if (e.target.closest('[data-f-reset]')) { GS.setParams({ slug: base().slug, size: base().size }); }
      });
      root.addEventListener('change', function (e) {
        var f = e.target.closest('[data-f]'); if (!f) return;
        var q = base(), k = f.getAttribute('data-f');
        q[k] = f.type === 'checkbox' ? (f.checked ? '1' : '') : f.value;
        GS.setParams(cleanParams(q));
      });
    }
  });

  function notFound(h, p) {
    return '<div class="wrap"><div class="page-h"></div><div class="empty"><div class="ill">' + IC.search + '</div><b>' + esc(h) + '</b><p class="small">' + esc(p) + '</p><div class="formacts"><a class="btn pri sm" href="#/compounds">Shop by compound</a><a class="btn ghost sm" href="#/vendors">Vendors</a></div></div></div>';
  }
  GS.notFound = notFound;

  /* ====================== VENDORS ====================== */
  var VSORT = { score: 'Grey Score', price: 'Lowest $/mg', purity: 'Best average purity', name: 'A to Z' };
  GS.route('vendors', {
    title: 'Vendors',
    render: function (p) {
      var regions = {}; G.vendors().forEach(function (v) { regions[v.region] = 1; });
      var ms = p.minScore || '';
      return '<div class="wrap"><div class="page-h"><div class="kicker">Vendors</div><h1>' + G.vendors().length + ' vendors, scored on evidence</h1><p class="lead">Every vendor carries a Grey Score from 0 to 10, built from six weighted dimensions: testing, COA freshness, lab diversity, price transparency, fulfilment and responsiveness. Open any vendor to see the breakdown and every listing with its lab report.</p></div>' +
        '<div class="toolbar"><div class="tb-row"><div class="field">' + IC.search + '<input type="search" data-vq value="' + esc(p.q || '') + '" placeholder="Search vendors or locations" aria-label="Search vendors"></div>' +
        '<label class="sr" for="vreg">Vendor location</label><select class="sel" id="vreg" data-vf="region"><option value="">All locations</option>' + Object.keys(regions).sort().map(function (r) { return '<option' + (p.region === r ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select>' +
        '<label class="sr" for="vsort">Sort vendors</label><select class="sel" id="vsort" data-vf="sort">' + Object.keys(VSORT).map(function (k) { return '<option value="' + k + '"' + ((p.sort || 'score') === k ? ' selected' : '') + '>' + VSORT[k] + '</option>'; }).join('') + '</select></div>' +
        '<div class="tb-row"><div class="seg" role="group" aria-label="Minimum Grey Score">' + [['', 'Any score'], ['5', '5+'], ['6', '6+'], ['6.5', '6.5+']].map(function (o) { return '<button type="button" data-ms="' + o[0] + '" aria-pressed="' + (String(ms) === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        '<label class="toggle"><input type="checkbox" data-vf="worldwide"' + (p.worldwide === '1' || p.worldwide === 'true' ? ' checked' : '') + '> Ships worldwide</label><span class="illus" title="Demo vendors from staging">Demo vendors</span></div></div>' +
        '<p class="count-line" data-vcount aria-live="polite"></p><div class="vgrid" data-vgrid style="margin-top:10px"></div></div>';
    },
    mount: function (root, p) {
      var state = { q: p.q || '', region: p.region || '', sort: p.sort || 'score', minScore: p.minScore || '', worldwide: (p.worldwide === '1' || p.worldwide === 'true') ? '1' : '' };
      var grid = $('[data-vgrid]', root), count = $('[data-vcount]', root);
      function paint() {
        var q = state.q.trim().toLowerCase();
        var list = G.rankedVendors(state.sort).filter(function (v) {
          if (state.region && v.region !== state.region) return false;
          if (state.worldwide && !v.ships_worldwide) return false;
          if (state.minScore && v.grey_score < +state.minScore) return false;
          if (q && v.name.toLowerCase().indexOf(q) < 0 && v.region.toLowerCase().indexOf(q) < 0 && !v.listings.some(function (l) { return l.compound.toLowerCase().indexOf(q) === 0; })) return false;
          return true;
        });
        count.textContent = GS.plural(list.length, 'vendor') + (state.region ? ' in ' + state.region : '') + (state.worldwide ? ' · ships worldwide' : '') + (state.minScore ? ' · Grey Score ' + state.minScore + '+' : '');
        grid.innerHTML = list.length ? list.map(GS.vendorCard).join('') : '<div class="empty" style="grid-column:1/-1"><div class="ill">' + IC.search + '</div><b>No vendor matches these filters</b><p class="small">Staging scores run from 2.8 to 6.9, so a high minimum narrows things fast.</p><button type="button" class="btn ghost sm" data-vreset>Reset filters</button></div>';
        GS.enhance(grid);
        var pp = cleanParams({ q: state.q, region: state.region, sort: state.sort === 'score' ? '' : state.sort, minScore: state.minScore, worldwide: state.worldwide });
        history.replaceState(null, '', GS.href('vendors', pp)); GS.current().params = pp; window.GreyPage.params = pp;
      }
      $('[data-vq]', root).addEventListener('input', function (e) { state.q = e.target.value; paint(); });
      root.addEventListener('change', function (e) { var f = e.target.closest('[data-vf]'); if (!f) return; state[f.getAttribute('data-vf')] = f.type === 'checkbox' ? (f.checked ? '1' : '') : f.value; paint(); });
      root.addEventListener('click', function (e) {
        var m = e.target.closest('[data-ms]'); if (m) { state.minScore = m.getAttribute('data-ms'); $$('[data-ms]', root).forEach(function (x) { x.setAttribute('aria-pressed', String(x === m)); }); paint(); }
        if (e.target.closest('[data-vreset]')) { GS.go('vendors', {}); }
      });
      paint();
    }
  });

  /* ====================== VENDOR ====================== */
  GS.route('vendor', {
    title: function (p) { var v = G.vendor(p.slug); return v ? v.name : 'Vendor'; },
    render: function (p) {
      var v = G.vendor(p.slug);
      if (!v) return notFound('We couldn\u2019t find that vendor', 'Browse the directory or search by name.');
      var heavy = v.score_dims.slice().sort(function (a, b2) { return b2.weight - a.weight; })[0], weak = v.score_dims.slice().sort(function (a, b2) { return a.value - b2.value; })[0];
      var dims = v.score_dims.map(function (d) {
        return '<div class="dim" data-spot="' + esc(GS.spotTokens(d.key, d.label, d.label.split(/\s*&\s*|\s+and\s+/)[0])) + '"' + (d === heavy ? ' data-luca-hot' : '') + '><span>' + esc(d.label) + ' <small>· weight ' + Math.round(d.weight * 100) + '%</small></span><b class="tnum">' + F.score(d.value) + '</b><span class="bar"><i data-w="' + (d.value / 10).toFixed(3) + '" style="transform:scaleX(0);background:' + GS.bandColor(d.value) + '"></i></span></div>';
      }).join('');
      var lc = function (t) { return t.replace(/&/g, 'and').replace(/^./, function (x) { return x.toLowerCase(); }); };
      var scoreSays = v.name + ': Grey Score ' + F.score(v.grey_score) + ' out of 10, ' + F.scoreLabel(v.grey_score) + ', ' + GS.rankLabel(v).replace(/^Rank /, 'ranked ').replace(/^Joint /, 'joint ') + '. ' +
        heavy.label.replace(/&/g, 'and') + ', the heaviest check at ' + Math.round(heavy.weight * 100) + '%, scores ' + F.score(heavy.value) + '.' +
        (weak !== heavy ? ' The weakest is ' + lc(weak.label) + ' at ' + F.score(weak.value) + '.' : '') + ' The breakdown is illustrative.';
      var ls = v.listings.slice().sort(function (a, b) { return a.compound.localeCompare(b.compound) || a.mg - b.mg; });
      var filt = p.show || 'all';
      var shown = ls.filter(function (l) { return filt === 'stock' ? l.in_stock : filt === 'verified' ? GS.coaInfo(l).state === 'verified' : true; });
      var coas = G.coas({ vendor: v.slug, sort: 'purity' });
      var b = v.badge;
      var minL = ls.filter(function (l) { return l.in_stock; }).sort(function (a, b2) { return a.price_mg - b2.price_mg; })[0];
      return '<div class="wrap">' +
        '<nav class="crumbs" aria-label="Breadcrumb"><a href="#/vendors">Vendors</a><span>/</span><span aria-current="page">' + esc(v.name) + '</span></nav>' +
        '<div class="vhead">' +
          '<div data-luca="vendor:' + esc(v.slug) + '"><div class="id">' + GS.mono(v) + '<div><div class="chips" style="margin-bottom:8px">' + (b ? '<span class="chip brass">' + esc(b.label) + '</span>' : '') + '<span class="chip ' + (/(watch|high)/.test(F.scoreBand(v.grey_score)) ? 'warn' : 'line') + '">' + F.scoreLabel(v.grey_score) + '</span>' + (v.ships_worldwide ? '<span class="chip ok">' + IC.globe + ' Ships worldwide</span>' : '') + '</div><h1>' + esc(v.name) + '</h1><p class="tag">' + esc(b ? b.title + '. ' + (b.text || '') : v.tagline) + '</p></div></div>' +
            '<div class="facts"><span>' + IC.pin + esc(v.region) + '</span><span>' + IC.truck + 'Delivery in about ' + v.ship_days[0] + '–' + v.ship_days[1] + ' days' + (v.ships_worldwide ? ', ships worldwide' : ' within ' + esc(v.region)) + '</span><span>' + IC.clock + 'On The Grey since ' + esc(v.member_since) + '</span></div>' +
            '<div style="margin-top:14px"><div class="tiny" style="margin-bottom:6px">Accepts (payment is arranged with the vendor)</div>' + GS.payChips(v) + '</div>' +
            '<div class="kpis"><div><b class="tnum">' + v.on_time_pct + '%</b><span>on-time dispatch</span></div><div><b class="tnum">' + v.response_hours + ' h</b><span>typical reply</span></div><div><b class="tnum">' + v.orders_90d + '</b><span>orders, 90 days</span></div><div data-luca="ratings:' + esc(v.slug) + '" role="group" aria-label="Buyer ratings"><b class="tnum">' + F.score(v.rating) + ' ' + GS.stars(v.rating) + '</b><span>' + v.rating_count + ' buyer ratings</span></div></div>' +
            '<p class="tiny" style="margin-top:8px">Dispatch, reply time, order volume and ratings are illustrative. Ratings are shown as an aggregate only.</p>' +
            '<div class="formacts" style="margin-top:14px"><button type="button" class="btn ghost sm" data-luca-ask="Is ' + esc(v.name) + ' legit?">' + IC.chat + ' Is ' + esc(v.name) + ' legit?</button>' + (minL ? '<a class="btn ghost sm" href="#/compound/' + esc(minL.compound_slug) + '?size=' + esc(minL.size.toLowerCase()) + '">Lowest $/mg here: ' + esc(minL.compound) + ' ' + F.mg(minL.price_mg) + '</a>' : '') + '</div>' +
          '</div>' +
          '<div class="scorecard" data-luca="score:' + esc(v.slug) + '" data-luca-figure="score" data-luca-label="' + esc(scoreSays) + '"><div class="sc-top">' + GS.ring(v.grey_score, 84, 7) + '<div><h2>Grey Score</h2><p class="small muted">' + GS.rankLabel(v) + ' · ' + F.scoreLabel(v.grey_score) + '</p></div><span class="illus" style="margin-left:auto">Illustrative breakdown</span></div><div class="dims">' + dims + '</div>' +
            '<p class="tiny">Testing ' + v.coa_verified + ' of ' + v.coa_count + ' COAs verified · average purity ' + (v.avg_purity ? F.pct(v.avg_purity) : '—') + ' · labs: ' + esc((v.labs || []).join(', ') || 'none on file') + '.</p></div>' +
        '</div>' +
        '<section class="offers" aria-labelledby="vl-h"><div class="offers-h"><div><h2 id="vl-h">Listings · ' + ls.length + '</h2><p class="small muted" style="margin-top:4px">Every listing with its lab report. Add to cart, or put it on a Bid List to invite competing offers.</p></div>' +
          '<div class="seg" role="group" aria-label="Show">' + [['all', 'All'], ['stock', 'In stock'], ['verified', 'Verified report']].map(function (o) { return '<button type="button" data-show="' + o[0] + '" aria-pressed="' + (filt === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
          (shown.length ? GS.offerTable(shown.map(function (l) { return GS.offerRow(l, { mode: 'vendor' }); }).join(''), { mode: 'vendor' }) : '<div class="empty"><b>Nothing to show with that filter</b></div>') +
        '</section>' +
        '<section class="blk"><div class="sec-h"><div><h2 data-luca="coas:' + esc(v.slug) + '">Lab reports from ' + esc(v.name) + '</h2><p>' + GS.plural(coas.length, 'report') + ' in the library. Each covers one lot.</p></div><a class="more" href="#/coas?vendor=' + esc(v.slug) + '">Open in the library</a></div>' +
          (coas.length ? '<div class="grid-3">' + coas.slice(0, 6).map(function (c) {
            return '<button type="button" class="panel" data-act="coa" data-coa="' + D.coas.indexOf(c) + '" style="text-align:left;font:inherit;display:grid;gap:6px;cursor:pointer"><span class="chips"><span class="chip ' + (c.status === 'Verified' ? 'ok' : 'warn') + '">' + (c.status === 'Verified' ? IC.check : IC.clock) + ' ' + esc(c.status) + '</span></span><b style="font-size:16px">' + esc(c.compound) + '</b><span class="purity">' + GS.purityBar(c.purity) + F.pct(c.purity) + '</span><span class="tiny">' + esc(c.lab) + ' · ' + esc(c.batch) + '</span></button>';
          }).join('') + '</div>' : '<div class="empty"><b>No lab reports in the library yet</b><p class="small">Listings without a report say so in their row.</p></div>') +
        '</section></div>';
    },
    mount: function (root) {
      root.addEventListener('click', function (e) {
        var s = e.target.closest('[data-show]'); if (s) { var q = Object.assign({}, GS.current().params); q.show = s.getAttribute('data-show') === 'all' ? '' : s.getAttribute('data-show'); GS.setParams(cleanParams(q)); }
      });
    }
  });

  /* ====================== COAS (lab-report library) ====================== */
  GS.route('coas', {
    title: 'Lab-report library',
    render: function (p) {
      var all = D.coas, ver = all.filter(function (c) { return c.status === 'Verified'; }).length;
      var labs = {}; all.forEach(function (c) { labs[c.lab] = (labs[c.lab] || 0) + 1; });
      var avg = all.reduce(function (s, c) { return s + c.purity; }, 0) / all.length;
      var vend = p.vendor ? G.vendor(p.vendor) : null;
      return '<div class="wrap"><div class="page-h"><div class="kicker">Lab-report library</div><h1>Every lab report, one place</h1><p class="lead">Third-party HPLC reports posted by vendors, checked by The Grey. One report per lot, linked from every listing it covers. Pending reports are visible but marked until checked.</p><p class="tiny demo-note">Demo reports from the staging dataset; real COAs load from the vendor API.</p></div>' +
        '<div class="coastats"><div><b class="tnum" data-count-to="' + all.length + '">' + all.length + '</b><span>reports on file</span></div><div><b class="tnum">' + ver + '</b><span>verified by The Grey</span></div><div><b class="tnum">' + Object.keys(labs).length + '</b><span>independent labs</span></div><div><b class="tnum">' + F.pct(avg, 2) + '</b><span>average HPLC purity</span></div></div>' +
        '<div class="toolbar"><div class="tb-row"><div class="field">' + IC.search + '<input type="search" data-kq value="' + esc(p.q || '') + '" placeholder="Search by compound, vendor, lab or batch" aria-label="Search lab reports"></div>' +
        '<label class="sr" for="klab">Lab</label><select class="sel" id="klab" data-kf="lab"><option value="">All labs</option>' + Object.keys(labs).sort().map(function (l) { return '<option' + (p.lab === l ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>' +
        '<label class="sr" for="ksort">Sort</label><select class="sel" id="ksort" data-kf="sort"><option value="">As posted</option><option value="purity"' + (p.sort === 'purity' ? ' selected' : '') + '>Highest purity</option><option value="purity-asc"' + (p.sort === 'purity-asc' ? ' selected' : '') + '>Lowest purity</option></select></div>' +
        '<div class="tb-row"><div class="seg" role="group" aria-label="Status">' + [['', 'All'], ['Verified', 'Verified'], ['Pending', 'Pending']].map(function (o) { return '<button type="button" data-ks="' + o[0] + '" aria-pressed="' + ((p.status || '') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
        (vend ? '<span class="chip brass">' + esc(vend.name) + ' <button type="button" data-kclear aria-label="Show all vendors" style="border:0;background:none;padding:0 0 0 4px;font-weight:700">\u00d7</button></span>' : '') + '</div></div>' +
        '<p class="count-line" data-kcount aria-live="polite"></p><div data-ktable style="margin-top:10px"></div><div class="more-row" data-kmore></div></div>';
    },
    mount: function (root, p) {
      var state = { q: p.q || '', lab: p.lab || '', sort: p.sort || '', status: p.status || '', vendor: p.vendor || '' }, limit = 40;
      var host = $('[data-ktable]', root), count = $('[data-kcount]', root), more = $('[data-kmore]', root);
      function paint() {
        var q = state.q.trim().toLowerCase(), cq = q ? G.findCompound(q) : null;
        var list = G.coas({ lab: state.lab || undefined, status: state.status || undefined, vendor: state.vendor || undefined, sort: state.sort || undefined }).filter(function (c) {
          if (!q) return true;
          return (cq && c.compound === cq.name) || [c.compound, c.vendor, c.lab, c.batch].join(' ').toLowerCase().indexOf(q) >= 0;
        });
        count.textContent = GS.plural(list.length, 'report') + (state.status ? ' · ' + state.status.toLowerCase() : '') + (state.lab ? ' · ' + state.lab : '');
        if (!list.length) { host.innerHTML = GS.brandName(q) ? '<div class="empty"><div class="ill">' + IC.info + '</div><b>Brand-name medicines are not listed on The Grey</b><p class="small">The library holds lab reports for research compounds only.</p></div>' : '<div class="empty"><div class="ill">' + IC.doc + '</div><b>No reports match</b><p class="small">Try another compound or lab.</p></div>'; more.innerHTML = ''; return; }
        host.innerHTML = '<table class="ctable"><thead><tr><th scope="col">Compound</th><th scope="col">Vendor</th><th scope="col">Lab</th><th scope="col">Batch</th><th scope="col">HPLC purity</th><th scope="col">Status</th><th scope="col"><span class="sr">Open</span></th></tr></thead><tbody>' +
          list.slice(0, limit).map(function (c) {
            var co = G.compound(c.compound), v = G.vendor(c.vendor);
            return '<tr><td class="k-c">' + (co ? '<a href="#/compound/' + esc(co.slug) + '" data-luca="compound:' + esc(co.slug) + '">' + esc(c.compound) + '</a>' : esc(c.compound)) + '</td>' +
              '<td class="k-v">' + (v ? '<a href="#/vendor/' + esc(v.slug) + '" data-luca="vendor:' + esc(v.slug) + '" style="font-weight:500">' + esc(c.vendor) + '</a>' : esc(c.vendor)) + '</td><td class="k-l">' + esc(c.lab) + '</td><td class="k-b tnum">' + esc(c.batch) + '</td>' +
              '<td class="k-p"><span class="purity">' + GS.purityBar(c.purity) + F.pct(c.purity) + '</span></td>' +
              '<td class="k-st"><span class="chip ' + (c.status === 'Verified' ? 'ok' : 'warn') + '">' + (c.status === 'Verified' ? IC.check : IC.clock) + ' ' + esc(c.status) + '</span></td>' +
              '<td class="k-go"><button type="button" class="btn ghost xs" data-act="coa" data-coa="' + D.coas.indexOf(c) + '">View report</button></td></tr>';
          }).join('') + '</tbody></table>';
        more.innerHTML = list.length > limit ? '<button type="button" class="btn ghost" data-kmorebtn>Show ' + Math.min(40, list.length - limit) + ' more of ' + (list.length - limit) + '</button>' : '';
        var pp = cleanParams(state); history.replaceState(null, '', GS.href('coas', pp)); GS.current().params = pp; window.GreyPage.params = pp;
      }
      $('[data-kq]', root).addEventListener('input', function (e) { state.q = e.target.value; limit = 40; paint(); });
      root.addEventListener('change', function (e) { var f = e.target.closest('[data-kf]'); if (f) { state[f.getAttribute('data-kf')] = f.value; limit = 40; paint(); } });
      root.addEventListener('click', function (e) {
        var s = e.target.closest('[data-ks]'); if (s) { state.status = s.getAttribute('data-ks'); $$('[data-ks]', root).forEach(function (x) { x.setAttribute('aria-pressed', String(x === s)); }); limit = 40; paint(); }
        if (e.target.closest('[data-kmorebtn]')) { limit += 40; paint(); }
        if (e.target.closest('[data-kclear]')) { state.vendor = ''; GS.setParams(cleanParams(state)); }
      });
      paint();
    }
  });
})();

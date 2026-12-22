/* The Grey · Option A: shared components + pages (home, vendors, vendor, compounds, compound, coas). */
(function () {
  'use strict';
  var G = window.Grey, A = window.GA, F = G.fmt, esc = F.esc, I = A.icon;
  var P = A.pages;

  /* =================== shared components =================== */
  A.vendorCard = function (v, o) {
    o = o || {};
    var dims = v.score_dims.map(function (d, i) {
      return '<div class="bar-row" style="--i:' + i + '"><span>' + esc(d.label) + '</span><span class="track"><span class="fill" style="--w:' + (d.value * 10).toFixed(0) + '%;--c:' + A.scoreColor(d.value) + '"></span></span><b>' + d.value.toFixed(1) + '</b></div>';
    }).join('');
    var cl = o.listing;
    return '<article class="vcard" data-luca="vendor:' + v.slug + '" data-rv style="--i:' + ((o.i || 0) % 4) + '">' +
      '<span class="vcard__tex" aria-hidden="true"></span>' +
      '<div class="vcard__top">' + A.avatar(v) + '<span class="scorechip"><span class="micro">Grey<br>Score</span>' + A.ring(v.grey_score, 'sm') + '</span></div>' +
      (v.badge ? '<div class="vcard__badge"><span class="badge-pill">' + esc(v.badge.label) + '</span><b>' + esc(v.badge.title) + '</b>' + (v.badge.text ? '<p>' + esc(v.badge.text) + '</p>' : '') + '</div>' : '') +
      '<div class="vcard__body">' +
      '<h3 class="vcard__name"><a href="#/vendor/' + v.slug + '">' + esc(v.name) + '</a></h3>' +
      '<p class="vcard__tag">' + esc(v.tagline) + '</p>' +
      '<div class="chipset"><span class="chip">' + I('clock') + A.shipDays(v) + '</span><span class="chip chip--line">' + I('pin') + esc(v.region) + '</span>' + (v.ships_worldwide ? '<span class="chip chip--line">' + I('globe') + 'Worldwide</span>' : '') + '</div>' +
      (cl ? '<p class="vcard__hint">' + esc(cl.compound) + ' ' + esc(cl.size) + ' from <b>' + F.mg(cl.price_mg) + '</b></p>' : '') +
      '<dl class="vcard__meta"><div><dt>Payment methods</dt><dd>' + esc(A.payShort(v)) + '</dd></div><div class="r"><dt>Region</dt><dd>' + esc(v.region) + '</dd></div></dl>' +
      '<div class="vcard__foot"><div><span class="micro">COAs</span><div style="margin-top:5px;font:600 12.5px/1.3 var(--font);letter-spacing:.04em" class="green">UPDATED <span class="muted" style="font-weight:500;letter-spacing:0">· ' + v.coa_count + ' on file</span></div></div>' +
      '<span style="display:flex;gap:8px;align-items:center"><button type="button" class="btn btn--xs btn--soft bd-toggle" data-act="bd-toggle" aria-label="Show score breakdown for ' + esc(v.name) + '">Score</button><a class="circbtn" href="#/vendor/' + v.slug + '" aria-label="Open ' + esc(v.name) + '" tabindex="-1">' + I('arrowUR') + '</a></span></div>' +
      '</div>' +
      '<div class="breakdown" data-luca="score:' + v.slug + '"><div class="breakdown__h"><span class="micro">Score breakdown</span><span class="illus">Illustrative</span></div><div class="bars">' + dims + '</div></div>' +
      '</article>';
  };

  A.vendorRow = function (v, o) {
    o = o || {};
    var cl = o.listing;
    return '<div class="vrow" data-luca="vendor:' + v.slug + '" data-key="' + v.slug + '">' +
      '<span class="vrow__rank">#' + String(v.rank).padStart(2, '0') + '</span>' +
      '<div class="vrow__who">' + A.avatar(v) + '<div><b><a href="#/vendor/' + v.slug + '">' + esc(v.name) + '</a></b><small>' + esc(v.region) + (v.ships_worldwide ? ' · ships worldwide' : '') + '</small></div></div>' +
      A.ring(v.grey_score, 'sm') +
      '<div class="vrow__c"><small>Shipping</small>' + A.shipDays(v) + '</div>' +
      '<div class="vrow__c keep"><small>' + (cl ? esc(cl.compound) + ' ' + esc(cl.size) : 'From') + '</small>' + (cl ? F.mg(cl.price_mg) : F.mg(v.min_price_mg)) + ' · ' + v.listing_count + ' listings</div>' +
      '<div class="vrow__c"><small>COAs</small><span class="green" style="font-weight:600">' + v.coa_count + '</span> on file' + (v.coa_pending ? ' · ' + v.coa_pending + ' pending' : '') + '</div>' +
      '<div class="vrow__c"><small>Avg purity</small>' + (v.avg_purity ? F.pct(v.avg_purity, 2) : '—') + '</div>' +
      '<a class="circbtn" href="#/vendor/' + v.slug + '" aria-label="Open ' + esc(v.name) + '" tabindex="-1" style="position:relative;z-index:2">' + I('arrowUR') + '</a>' +
      '</div>';
  };

  A.coaCard = function (c, i) {
    var v = G.vendor(c.vendor), cp = G.compound(c.compound);
    var w = Math.max(4, Math.min(100, (c.purity - 97) / 3 * 100));
    var pend = c.status !== 'Verified';
    return '<article class="coacard" data-rv style="--i:' + ((i || 0) % 3) + '"' + (cp ? ' data-luca="compound:' + cp.slug + '"' : '') + '>' +
      '<button type="button" class="cover" data-act="coa-open" data-batch="' + esc(c.batch) + '" aria-label="Open lab report ' + esc(c.compound) + ' batch ' + esc(c.batch) + '"></button>' +
      '<div class="coacard__top"><span class="coaico' + (pend ? ' is-pending' : '') + '">' + I('coa', 'i--lg') + '</span><span class="purity"><small>Purity</small><b class="' + (c.purity >= 99 ? 'green' : '') + '">' + F.pct(c.purity) + '</b></span></div>' +
      '<div class="coacard__body"><h3>' + esc(c.compound) + '</h3><span class="batch">Batch ID ' + esc(c.batch) + '</span>' +
      '<div class="pmeter"><i style="--w:' + w.toFixed(0) + '%"></i></div><div class="pmeter-scale"><span>97%</span><span>100%</span></div>' +
      '<dl><div><dt>Vendor</dt><dd>' + esc(c.vendor) + '</dd></div><div><dt class="r">Lab name</dt><dd class="r">' + esc(c.lab) + '</dd></div><div><dt>Status</dt><dd class="' + (pend ? 'amber' : 'green') + '">' + esc(c.status) + '</dd></div></dl>' +
      '<span class="coacard__view circbtn" aria-hidden="true">' + I('eye') + '</span>' +
      '</div></article>';
    void v;
  };

  /* certificate modal body */
  A.certificate = function (c) {
    var v = G.vendor(c.vendor), cp = G.compound(c.compound), r = A.seed(c.batch);
    // a deterministic chromatogram-style trace: main peak area ~ purity, small impurity peaks
    var W = 640, H = 150, peaks = [[0.46, 1, 0.012]];
    var nimp = 3 + Math.floor(r() * 3);
    for (var k = 0; k < nimp; k++) peaks.push([0.12 + r() * 0.76, (100 - c.purity) / 100 * (2 + r() * 5), 0.006 + r() * 0.008]);
    var pts = [];
    for (var x = 0; x <= 200; x++) {
      var t = x / 200, y = 0.006 * Math.sin(t * 40 + r()) * 0.3;
      peaks.forEach(function (p) { y += p[1] * Math.exp(-Math.pow(t - p[0], 2) / (2 * p[2] * p[2])); });
      pts.push([t * W, H - 12 - Math.min(1, y) * (H - 26)]);
    }
    var d = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' L');
    var pend = c.status !== 'Verified';
    return '<div class="cert">' +
      '<div class="cert__h"><div><span class="eyebrow">' + I('coa', 'i--sm') + 'Certificate of analysis · Batch ' + esc(c.batch) + '</span><h2 class="d-m" style="margin-top:14px">' + esc(c.compound) + '</h2></div>' +
      '<span class="chip ' + (pend ? 'chip--amber' : 'chip--green') + '">' + I(pend ? 'clock' : 'checkc') + esc(c.status) + '</span></div>' +
      '<div class="cert__grid"><div><small>Purity (HPLC)</small><b class="' + (c.purity >= 99 ? 'green' : '') + '">' + F.pct(c.purity) + '</b></div><div><small>Lab</small><b>' + esc(c.lab) + '</b></div><div><small>Vendor</small><b>' + esc(c.vendor) + '</b></div><div><small>Lot</small><b>' + esc(c.batch) + '</b></div></div>' +
      '<div class="trace"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span class="micro">Chromatogram</span><span class="illus">Illustrative render</span></div>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Illustrative chromatogram with one main peak"><defs><linearGradient id="trfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2FA866" stop-opacity=".25"/><stop offset="1" stop-color="#2FA866" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="M0,' + (H - 12) + ' H' + W + '" stroke="rgba(35,35,35,.15)"/>' +
      '<path class="ta" d="' + d + ' L' + W + ',' + (H - 12) + ' L0,' + (H - 12) + ' Z"/><path class="tl" pathLength="1" d="' + d + '"/>' +
      '<text x="' + (0.46 * W + 10) + '" y="22" font-size="11" fill="#63625E" font-family="Inter">Main peak · ' + F.pct(c.purity) + '</text></svg></div>' +
      '<p class="cert__note">Each COA covers one lot. Purity is reported by the named third-party lab for this batch only; other lots need their own report. Demo report from the staging dataset; real COAs load from the vendor API. For laboratory research use only.</p>' +
      '<div class="cert__acts">' + (v ? '<a class="btn btn--dark btn--sm" href="#/vendor/' + v.slug + '?tab=coas">' + esc(v.name) + ' ' + I('arrow', 'i--go') + '</a>' : '') +
      (cp ? '<a class="btn btn--soft btn--sm" href="#/compound/' + cp.slug + '">Compare ' + esc(cp.name) + ' offers</a>' : '') +
      '<button type="button" class="btn btn--soft btn--sm" data-luca-ask="Is the ' + esc(c.compound) + ' COA ' + esc(c.batch) + ' from ' + esc(c.vendor) + ' good?">' + I('sparkle') + 'Ask Luca</button></div>' +
      '</div>';
  };

  /* compound monogram: BPC, TB, AOD, GHK, Re, Ti… tinted by research category */
  var CAT_HUE = { Metabolic: 152, Repair: 28, 'GH axis': 210, Neuro: 262, Longevity: 46, Immune: 190, Endocrine: 330, Melanocortin: 12 };
  A.mono = function (name, cat, cls) {
    var m = /^([A-Z]{2,4})(?=[-\d]|$)/.exec(name) || /^([A-Z]{2,4})\b/.exec(name), t = m ? m[1] : name.slice(0, 2);
    return '<span class="mono' + (cls ? ' ' + cls : '') + '" style="--h:' + (CAT_HUE[cat] != null ? CAT_HUE[cat] : 150) + '" aria-hidden="true">' + esc(t) + '</span>';
  };
  /* listing card (vendor page): one card per compound, size toggle if the vendor lists both sizes */
  A.listingCard = function (group, i, o) {
    o = o || {};
    var first = (o.pick && group.filter(function (l) { return l.id === o.pick; })[0]) || group.filter(function (l) { return l.in_stock; })[0] || group[0];
    var cp = G.compound(first.compound);
    var variants = group.map(function (l) {
      var coa = G.bestCoa(l), out = !l.in_stock;
      return '<div class="lvar" data-size="' + esc(l.size) + '" data-luca="listing:' + esc(l.id) + '"' + (l === first ? '' : ' hidden') + '>' +
        '<p class="lcard__size">' + esc(l.size) + ' vial' + (l.coa ? '<span>COA ' + esc(l.coa) + '</span>' : '') + '</p>' +
        '<h3><a href="#/compound/' + l.compound_slug + '">' + esc(l.compound) + '</a></h3>' +
        '<div class="chipset"><span class="chip">MOQ ' + esc(A.moq(l)) + '</span><span class="chip">' + I('truck') + esc(l.ship) + '</span>' +
        '<span class="chip ' + (out ? 'chip--mute' : 'chip--green') + '">' + (out ? 'Out of stock' : 'In stock') + '</span><span class="chip">Compound ' + F.score(l.compound_score) + '</span>' +
        (l.under_review ? '<span class="chip chip--amber">' + I('info') + 'Under review</span>' : '') + '</div>' +
        (coa ? '<button type="button" class="lcard__coa is-link" data-act="coa-open" data-batch="' + esc(coa.batch) + '" aria-label="Open lab report ' + esc(l.compound + ' ' + coa.batch) + '"><span class="coaico' + (coa.status !== 'Verified' ? ' is-pending' : '') + '" style="width:30px;height:30px">' + I('coa', 'i--sm') + '</span><span><b>' + F.pct(coa.purity) + '</b> · ' + esc(coa.lab) + ' · <span class="' + (coa.status === 'Verified' ? 'green' : 'amber') + '">' + esc(coa.status) + '</span></span>' + I('chevR', 'i--sm') + '</button>' :
          '<div class="lcard__coa is-missing"><span class="coaico is-pending" style="width:30px;height:30px">' + I('coa', 'i--sm') + '</span><span>' + (l.coa ? 'Vendor report dated <b>' + esc(l.coa) + '</b> isn’t uploaded yet' : 'No lab report for this lot yet') + '</span><button type="button" class="linkbtn" data-act="request-coa" data-vendor="' + esc(l.vendor_slug) + '">Request COA</button></div>') +
        '<div class="gap"></div>' +
        '<div class="lcard__price"><div><span class="p">' + F.usd(l.price_vial) + '<small> /vial</small></span><span class="pm">' + F.mg(l.price_mg) + '</span></div>' + (l.moq_n > 1 ? '<span class="micro">Min ' + l.moq_n + '</span>' : '') + '</div>' +
        '<div class="lcard__acts" data-scope>' + A.qty(Math.max(1, l.moq_n), 1) +
        '<button type="button" class="btn btn--dark btn--sm" data-act="bl-add" data-listing="' + esc(l.id) + '">' + I('plus', 'i--sm') + 'Bid List</button>' +
        '<button type="button" class="btn btn--soft btn--sm" data-act="cart-add" data-listing="' + esc(l.id) + '"' + (out ? ' disabled aria-disabled="true"' : '') + ' aria-label="Add ' + esc(l.compound + ' ' + l.size) + ' to cart">' + I('bag', 'i--sm') + 'Cart</button></div>' +
        '</div>';
    }).join('');
    var sizes = group.length > 1 ? '<div class="seg" role="group" aria-label="Vial size">' + group.map(function (l) { return '<button type="button" data-act="lsize" data-size="' + esc(l.size) + '" aria-pressed="' + (l === first) + '">' + esc(l.size) + '</button>'; }).join('') + '</div>' : '<span class="micro">' + esc(cp ? cp.category : '') + '</span>';
    return '<article class="lcard' + (first.in_stock ? '' : ' is-out') + (o.cls ? ' ' + o.cls : '') + '" data-rv style="--i:' + ((i || 0) % 3) + '" data-luca="compound:' + first.compound_slug + '"><div class="lcard__top">' + A.mono(first.compound, cp && cp.category) + sizes + '</div>' + variants + '</article>';
  };

  /* search suggestions (hero + palette) */
  A.searchHTML = function (text) {
    var t = String(text || '').trim();
    var h = '';
    if (!t) {
      h += '<div class="sg-group"><span class="micro">Trending searches</span>' + (G.data.trending_searches || []).map(function (n) { var c = G.compound(n); if (!c) return ''; var s = A.cstats(c); return item('#/compound/' + c.slug, '<span class="sg-ico">' + esc(c.name.slice(0, 2)) + '</span>', esc(c.name), esc(c.category) + ' · ' + s.vendors + ' vendors', 'from ' + F.mg(s.min)); }).join('') + '</div>';
      h += '<div class="sg-group"><span class="micro">Top Grey Scores</span>' + topVendors(3).map(function (v) { return item('#/vendor/' + v.slug, A.avatar(v), esc(v.name), esc(v.region) + ' · ' + F.scoreLabel(v.grey_score), A.ring(v.grey_score, 'xs')); }).join('') + '</div>';
      return h;
    }
    var brand = Object.keys(G.brands || {}).filter(function (b) { return t.toLowerCase().indexOf(b) >= 0; })[0];
    if (brand) return '<div class="sg-note">The Grey lists research compounds from vetted vendors, not branded medicines. Try a compound name such as BPC-157 or Retatrutide.</div>';
    var r = G.search(t, 6);
    if (r.compounds.length) h += '<div class="sg-group"><span class="micro">Compounds</span>' + r.compounds.slice(0, 5).map(function (c) { var s = A.cstats(c); return item('#/compound/' + c.slug, '<span class="sg-ico">' + esc(c.name.slice(0, 2)) + '</span>', esc(c.name), esc(c.category) + ' · ' + s.vendors + ' vendors · ' + s.stockVendors + ' in stock', 'from ' + F.mg(s.min)); }).join('') + '</div>';
    if (r.listings.length) h += '<div class="sg-group"><span class="micro">Lowest $/mg in stock · ' + esc(r.compounds[0].name) + '</span>' + r.listings.slice(0, 3).map(function (l) { var v = G.vendor(l.vendor_slug); return item('#/vendor/' + v.slug + '?tab=listings', A.avatar(v), esc(v.name), esc(l.size) + ' · ' + F.usd(l.price_vial) + '/vial · ' + esc(l.ship), F.mg(l.price_mg)); }).join('') + '</div>';
    if (r.vendors.length) h += '<div class="sg-group"><span class="micro">Vendors</span>' + r.vendors.slice(0, 4).map(function (v) { return item('#/vendor/' + v.slug, A.avatar(v), esc(v.name), esc(v.region) + ' · ' + v.listing_count + ' listings', A.ring(v.grey_score, 'xs')); }).join('') + '</div>';
    if (/\bcoa|lab|report|purity|test/i.test(t)) h += '<div class="sg-group">' + item('#/coas', '<span class="sg-ico">' + I('coa') + '</span>', 'Browse the COA library', '213 lab reports from 6 labs', '') + '</div>';
    if (!h) h = '<div class="sg-empty">No match for “' + esc(t) + '”. Try BPC-157, Retatrutide, “reta”, a vendor name or a country.</div>';
    return h;
    function item(href, ico, main, sub, side) { return '<a class="sg-item" role="option" href="' + href + '">' + ico + '<span class="sg-main"><b>' + main + '</b><small>' + sub + '</small></span><span class="sg-side">' + side + '</span></a>'; }
  };
  A.bindSuggest = function (input, list, opts) {
    opts = opts || {};
    var idx = -1;
    function items() { return Array.prototype.slice.call(list.querySelectorAll('.sg-item')); }
    function paint() { items().forEach(function (it, i) { it.setAttribute('aria-selected', i === idx ? 'true' : 'false'); it.id = (opts.prefix || 'sg') + '-' + i; if (i === idx) { it.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', it.id); } }); if (idx < 0) input.removeAttribute('aria-activedescendant'); }
    function render() {
      list.innerHTML = A.searchHTML(input.value); idx = -1; paint(); if (opts.open) opts.open(true);
      var rings = list.querySelectorAll('.ring');
      if (A.reduced) rings.forEach(function (r) { r.classList.add('is-in'); });
      else requestAnimationFrame(function () { requestAnimationFrame(function () { rings.forEach(function (r) { r.classList.add('is-in'); }); }); });
    }
    input.addEventListener('input', render);
    input.addEventListener('focus', function () { render(); });
    input.addEventListener('keydown', function (e) {
      var its = items();
      if (e.key === 'ArrowDown') { e.preventDefault(); idx = Math.min(its.length - 1, idx + 1); paint(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(-1, idx - 1); paint(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        var pick = its[idx >= 0 ? idx : 0];
        if (pick) { location.hash = pick.getAttribute('href'); if (opts.done) opts.done(); }
        else if (input.value.trim()) { A.go('vendors', { q: input.value.trim() }); if (opts.done) opts.done(); }
      } else if (e.key === 'Escape') { if (opts.open) opts.open(false); if (opts.done) opts.done(); }
    });
    list.addEventListener('click', function (e) { if (e.target.closest('.sg-item') && opts.done) setTimeout(opts.done, 0); });
    return { render: render };
  };

  /* Luca fallback when the Luca shell is not loaded: answer quickly from the page's own data */
  A.quickAnswer = function (q) {
    var t = String(q || ''), cs = G.findCompounds(t).map(function (f) { return f.compound; }), out = '';
    var brand = Object.keys(G.brands || {}).filter(function (b) { return t.toLowerCase().indexOf(b) >= 0; })[0];
    if (brand) return 'The Grey lists research compounds from vetted vendors, not branded or prescription medicines. Everything here is for laboratory research use only.';
    if (cs.length) {
      var c = cs[0], ch = G.cheapest(c), bt = G.bestTested(c, 1)[0];
      out = '<b>' + esc(c.name) + '</b>: ' + (ch ? 'lowest in-stock price is <b>' + F.mg(ch.price_mg) + '</b> (' + esc(ch.size) + ') at <a href="#/vendor/' + ch.vendor_slug + '">' + esc(ch.vendor) + '</a>. ' : 'nothing in stock right now. ') +
        (bt ? 'Best verified COA: <b>' + F.pct(bt.purity) + '</b> from ' + esc(bt.vendor.name) + ' (' + esc(bt.coa.lab) + '). ' : '') + '<a href="#/compound/' + c.slug + '">Compare every offer →</a>';
      return out;
    }
    if (/test|purity|coa|lab/i.test(t)) { var b = G.bestTested(null, 3); return 'Best testing records right now: ' + b.map(function (r) { return '<a href="#/vendor/' + r.vendor.slug + '">' + esc(r.vendor.name) + '</a> (' + F.pct(r.purity, 2) + ' avg purity)'; }).join(', ') + '. <a href="#/coas">Open the COA library →</a>'; }
    if (/ship|country|deliver/i.test(t)) { var ww = G.vendors().filter(function (v) { return v.ships_worldwide; }).length; return ww + ' vendors ship worldwide; the rest ship within their region. <a href="#/vendors?ship=ww">See vendors that ship worldwide →</a>'; }
    if (/bid/i.test(t)) return 'Put compounds on one Bid List and send it out: every vendor that stocks all of it has 24 hours to send its own offer, at or under its listed prices. You never name a price, and you can accept any offer the moment it lands. <a href="#/bidding">Start a Bid List →</a> · <a href="#/bids-won">Live bids →</a>';
    return 'I can compare price per mg, check lab reports and find vendors that ship to you. Try a compound name like “reta” or “BPC-157”. <a href="#/vendors">Browse vendors →</a>';
  };

  /* A-06: below 700px the filter selects live in a floating sheet opened by a "Filters (n)" button.
     On desktop .fsheet is display:contents, so the selects sit in the filter grid as before. */
  A.sheetParts = function (title, goId) {
    return {
      head: '<div class="fsheet__h"><b>' + esc(title) + '</b><button type="button" class="iconbtn" data-sheet="close" aria-label="Close filters">' + I('close') + '</button></div>',
      foot: '<div class="fsheet__f"><button type="button" class="clearall" data-clear="all" data-kclear="1">Clear all</button><button type="button" class="btn btn--dark btn--sm" data-sheet="close" id="' + goId + '">Show results</button></div>'
    };
  };
  A.sheetBtn = function (id) { return '<button type="button" class="btn btn--soft btn--sm ftoggle" data-sheet="open" aria-controls="' + id + '" aria-expanded="false">' + I('filter', 'i--sm') + 'Filters<span class="count is-zero" data-fcount>0</span></button>'; };
  A.filterSheet = function (el) {
    var sheet = el.querySelector('.fsheet'), btn = el.querySelector('[data-sheet="open"]');
    if (!sheet || !btn) return { destroy: function () {}, count: function () {} };
    var scrim = document.createElement('div'); scrim.className = 'fsheet__scrim'; scrim.setAttribute('data-sheet', 'close'); sheet.parentNode.insertBefore(scrim, sheet);
    var isOpen = false, mq = window.matchMedia ? matchMedia('(max-width: 700px)') : null;
    function open() {
      isOpen = true; sheet.classList.add('is-open'); scrim.classList.add('is-on');
      sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('data-luca-avoid', ''); btn.setAttribute('aria-expanded', 'true');
      A.layout(); setTimeout(function () { var f = sheet.querySelector('select'); if (f) f.focus({ preventScroll: true }); }, 80);
    }
    function close(quiet) {
      if (!isOpen) return; isOpen = false; sheet.classList.remove('is-open'); scrim.classList.remove('is-on');
      sheet.removeAttribute('role'); sheet.removeAttribute('aria-modal'); sheet.removeAttribute('data-luca-avoid'); btn.setAttribute('aria-expanded', 'false');
      A.layout(); if (!quiet) btn.focus({ preventScroll: true });
    }
    function onClick(e) { var b = e.target.closest('[data-sheet]'); if (!b || !el.contains(b)) return; if (b.dataset.sheet === 'open') open(); else close(); }
    function onKey(e) {
      if (!isOpen) return;
      if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
      if (e.key === 'Tab') {
        var fs = Array.prototype.slice.call(sheet.querySelectorAll('select, button, input')).filter(function (x) { return x.offsetParent !== null; });
        if (!fs.length) return; var a = fs[0], z = fs[fs.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    }
    function onMq() { if (mq && !mq.matches) close(true); }
    el.addEventListener('click', onClick); document.addEventListener('keydown', onKey, true);
    if (mq && mq.addEventListener) mq.addEventListener('change', onMq);
    return {
      count: function (n, shown, unit) {
        var c = btn.querySelector('[data-fcount]'); c.textContent = n; c.classList.toggle('is-zero', !n);
        btn.setAttribute('aria-label', 'Filters' + (n ? ', ' + n + ' active' : ''));
        var go = sheet.querySelector('.fsheet__f .btn'); if (go) go.textContent = 'Show ' + F.plural(shown, unit);
      },
      destroy: function () { close(true); document.removeEventListener('keydown', onKey, true); if (mq && mq.removeEventListener) mq.removeEventListener('change', onMq); }
    };
  };

  /* 'Top trusted vendors' is a recommendation: staging's placeholder vendor (Grey Demo Peptides, Grey.isPlaceholder) stays
     in the directory but is never featured, as in Grey.bestTested and Luca's own top-vendor answers */
  function topVendors(n) { return G.rankedVendors('score').filter(function (v) { return !(G.isPlaceholder && G.isPlaceholder(v)); }).slice(0, n); }
  function trendLabel(c) { return c.trend ? '<span class="chip chip--green">' + I('trend', 'i--sm') + '+' + c.trend + '%</span>' : ''; }

  /* =================== HOME =================== */
  P.home = {
    title: 'Trust isn’t given. It’s verified.',
    render: function () {
      var nV = G.vendors().length, nC = G.data.coas.length, nL = G.listings({}).length, nCo = G.compounds().length;
      var ticker = tickerItems();
      var board = G.compounds().slice().sort(function (a, b) { return (b.trend || 0) - (a.trend || 0) || b.listing_count - a.listing_count; }).slice(0, 6);
      var bpc = G.cheapest('BPC-157', '10mg'), best = { vendor: G.rankedVendors('score')[0] };
      var topCoa = G.coas({ status: 'Verified', sort: 'purity' }).filter(function (c) { return c.purity < 99.95; })[0];
      return '' +
        '<section class="hero" id="hero">' +
        '<img class="hero__dna" src="img/home-banner-back-shape1.webp" alt="" data-depth="-.35" data-scroll=".12" width="1100" height="794">' +
        '<img class="hero__bub" src="img/home-banner-back-shape2.webp" alt="" data-depth=".6" data-scroll="-.08" loading="lazy" width="560" height="741">' +
        '<div class="wrap hero__grid">' +
        '<div class="hero__copy">' +
        '<span class="eyebrow"><span class="live-dot"></span>The intelligent layer · ' + nL + ' live listings</span>' +
        '<h1 class="d-xl" style="margin-top:22px"><span class="ln l1"><span>Trust isn’t given.</span></span><span class="ln l2"><span>It’s verified.</span></span></h1>' +
        '<p class="lede">Discover trusted vendors. Compare compound pricing. Review verified COAs. The intelligence layer for grey markets.</p>' +
        '<div class="hero__cta"><a class="btn btn--dark" href="#/vendors">Explore vendors ' + I('arrow', 'i--go') + '</a><a class="btn btn--line" href="#/apply">Apply as vendor</a></div>' +
        '<div class="hero__search" data-luca="search-wrap"><form class="bigsearch" role="search" data-form="hero-search" onsubmit="return false">' + I('search') +
        '<input id="hero-q" type="search" data-luca="search" placeholder="Search compounds & vendors…" autocomplete="off" spellcheck="false" aria-label="Search compounds and vendors" aria-controls="hero-sg" aria-autocomplete="list" role="combobox" aria-expanded="false">' +
        '<button class="go" type="submit" aria-label="Search">' + I('arrow') + '</button></form>' +
        '<div class="suggest" id="hero-sg" role="listbox" aria-label="Suggestions"></div>' +
        '<div class="trending"><span class="micro">Trending</span>' + (G.data.trending_searches || []).map(function (n) { var c = G.compound(n); return c ? '<a href="#/compound/' + c.slug + '" data-luca="compound:' + c.slug + '">' + esc(c.name) + '</a>' : ''; }).join('') + '</div></div>' +
        '</div>' +
        '<div class="hero__art" aria-hidden="true">' +
        '<div class="hero__mol" data-depth=".45" data-rot="4"><img src="img/compliances-verified-vendor-img.webp" alt="" width="900" height="900" fetchpriority="high"></div>' +
        (topCoa ? '<div class="floatcard floatcard--a glass" data-depth="1.1"><span class="ico">' + I('coa') + '</span><span><b>COA verified · ' + F.pct(topCoa.purity) + '</b><small>' + esc(topCoa.compound) + ' · ' + esc(topCoa.lab) + '</small></span></div>' : '') +
        (best ? '<div class="floatcard floatcard--b glass" data-depth="-.9">' + A.ring(best.vendor.grey_score, 'sm') + '<span><b>' + esc(best.vendor.name) + '</b><small>Ranked #1 by Grey Score</small></span></div>' : '') +
        (bpc ? '<div class="floatcard floatcard--c glass" data-depth=".7"><span class="ico" style="background:#232323;color:#fff">' + I('chart') + '</span><span><b>BPC-157 · ' + F.mg(bpc.price_mg) + '</b><small>Lowest in stock · ' + esc(bpc.vendor) + '</small></span></div>' : '') +
        '</div>' +
        '</div></section>' +

        '<section class="ticker" aria-label="Live market ticker"><span class="ticker__lbl"><span class="live-dot" style="width:7px;height:7px;border-radius:50%;background:#6FD69A;box-shadow:0 0 10px #6FD69A"></span>Live market</span><div class="ticker__track" aria-live="off">' + ticker + ticker.replace(/<span class="tk"/g, '<span aria-hidden="true" class="tk"') + '</div></section>' +

        '<section class="sec"><div class="wrap"><div class="pillars">' +
        pillar('shield', 'Vetted vendors', 'Every vendor is vetted for legitimacy and reliability before they can list.', nV, 'vendors', 0) +
        pillar('coa', 'Verified COAs', 'Real third-party lab results, one report per lot, with purity on every card.', nC, 'lab reports', 1) +
        pillar('chart', 'Price intelligence', 'Compare price per mg across every vendor carrying a compound.', nL, 'listings', 2) +
        pillar('globe', 'Shipping insights', 'Real dispatch times and fulfilment reliability by region.', nCo, 'compounds', 3) +
        '</div></div></section>' +

        '<section class="sec sec--top0"><div class="wrap"><div class="panel-dark askluca" data-rv>' +
        '<div><div class="askluca__id"><span class="orb" aria-hidden="true"></span><span class="pill-dark"><i></i>Ask Luca · AI personal shopper</span></div>' +
        '<h2 class="d-m">Questions about<br><span class="hl has-caret" id="ask-word">lab reports</span></h2>' +
        '<p class="lede">Compare prices per mg, check lab reports and find vendors who ship to you, in seconds. Luca builds Bid Lists and sends them out to bid for you.</p></div>' +
        '<div><form class="askbox" data-form="ask"><label class="sr-only" for="ask-q">Ask Luca</label><input id="ask-q" type="text" placeholder="Ask about a vendor, a lab report or a compound" autocomplete="off"><button class="btn btn--dark" type="submit">Ask ' + I('arrow', 'i--go') + '</button></form>' +
        '<div class="askchips">' + ['Who sells Retatrutide for the least per mg?', 'Which vendors have the best testing?', 'Which vendors ship to my country?', 'Build a Bid List: BPC-157 and TB-500, 10 vials each', 'Send my Bid List to the 5 best-matched vendors'].map(function (q) { return '<button type="button" class="askchip" data-luca-ask="' + esc(q) + '">' + I('sparkle') + esc(q) + '</button>'; }).join('') + '</div>' +
        '<div class="askticks"><span>' + I('check') + 'Live listings and prices</span><span>' + I('check') + 'Every answer shows its sources</span><span>' + I('check') + 'Research use only</span></div>' +
        '<div class="askanswer" id="ask-answer" hidden aria-live="polite"></div></div>' +
        '</div></div></section>' +

        '<section class="sec sec--top0"><div class="wrap">' +
        A.secHead('Top trusted<br>vendors', '<span>Vendors you can buy anything from, with trust and quality. ' + (A.hover ? 'Hover a card' : 'Tap Score on a card') + ' for its score breakdown.</span><a class="btn btn--soft btn--sm" href="#/vendors">View all vendors ' + I('arrow', 'i--go') + '</a>') +
        '<div class="scroller scroller--4">' + topVendors(4).map(function (v, i) { return A.vendorCard(v, { i: i }); }).join('') + '</div>' +
        '</div></section>' +

        '<section class="sec sec--top0"><div class="wrap"><div class="panel-dark bidpromo" data-rv>' +
        '<div><span class="eyebrow">' + I('gavel', 'i--sm') + 'Bidding</span><h2 class="d-m" style="margin-top:18px">Send it out.<br>Vendors compete.</h2>' +
        '<p class="lede" style="margin-top:18px;color:var(--on-dark-2)">Send one Bid List to every vendor that stocks all of it. Each has 24 hours to send its own offer, at or under its listed prices; you never name a price. Accept any time, or decline and ask for better.</p>' +
        '<div class="bidpromo__cta"><a class="btn btn--light" href="#/bidding">How bidding works ' + I('arrow', 'i--go') + '</a><a class="btn btn--ghost-dark" href="#/bids-won" data-luca="nav:bids-won"><span class="livedot" aria-hidden="true"></span>Live bids</a></div></div>' +
        '<div class="minboard" id="minboard" aria-label="Example bid board" role="img"></div>' +
        '</div></div></section>' +

        '<section class="sec sec--top0"><div class="wrap">' +
        A.secHead('The market<br>board', '<span>Best price per mg right now, the spread across vendors, and who has it in stock.</span><a class="btn btn--soft btn--sm" href="#/compounds">All ' + nCo + ' compounds ' + I('arrow', 'i--go') + '</a>') +
        '<div class="board" data-rv>' + board.map(boardRow).join('') + '</div>' +
        '</div></section>' +

        '<section class="sec"><div class="wrap">' +
        A.secHead('The foundation<br>of trust', '<span>Six things every listing on The Grey is held to.</span>') +
        '<div class="found">' +
        '<div class="found__col found__col--l">' + found('card', 'Transparent pricing', 'Clear price per mg') + found('checkc', 'Verified vendors', 'Manual accreditation') + found('globe', 'Global shipping', 'Worldwide coverage') + '</div>' +
        '<div class="found__art" data-depth=".25" data-rot="2" data-rv="scale"><img src="img/foundation-trust-a.webp" alt="" loading="lazy" width="560" height="783"></div>' +
        '<div class="found__col found__col--r">' + found('coa', 'Updated COAs', 'Current testing data') + found('sparkle', 'Vendor intelligence', 'Smarter vendor decisions') + found('shield', 'Verified data', 'Verified and current') + '</div>' +
        '</div></div></section>';

      function pillar(ic, h, p, n, unit, i) { return '<div class="pillar" data-rv style="--i:' + i + '"><span class="pillar__ico">' + I(ic) + '</span><h3>' + h + '</h3><p>' + p + '</p><span class="pillar__stat"><span data-count="' + n + '">' + n + '</span><small>' + unit + '</small></span></div>'; }
      function found(ic, h, p) { return '<div class="found__item" data-rv><span class="ico">' + I(ic) + '</span><h3>' + h + '</h3><p>' + p + '</p></div>'; }
    },
    mount: function (el) {
      var hero = el.querySelector('#hero');
      requestAnimationFrame(function () { hero.classList.add('is-in'); });
      // hero search
      var inp = el.querySelector('#hero-q'), sg = el.querySelector('#hero-sg');
      var stopTw = A.typewriter(inp, ['Retatrutide 10mg…', 'BPC-157 under $3/mg…', 'Vendors that ship to Canada…', '“reta” or “tirz” works too…', 'Grey Demo Peptides…'], 'Search ');
      /* The open suggestions are a no-go zone for Luca (FIX-ROUND C1): data-luca-avoid + 'grey:layout', so neither Lucas,
         their bubbles nor tour cards stand on the rows the visitor has to pick ("type BPC-157, then pick it").
         They also get room: the hero search sits low in the first screen, so the list would run under the bottom band
         where Luca, his tour card and the concept switcher live. The page glides up just enough (never tucking the
         search under the header) for the whole list to clear that band; when it still can't, the list scrolls inside.
         While open, the hero lets the list run past its bottom edge and lifts it above the floating cards (a.css .has-sg). */
      var form = el.querySelector('.bigsearch'), sgOn = false, sgH = 0, sgGlide = 0;
      // the bottom band kept clear for Luca, his bubble or tour card and the switcher pill; on phones about a third of the
      // screen (roughly where a keyboard would start), so the list ends within thumb reach
      function sgFloor() { var h = window.innerHeight; return h - (window.innerWidth < 700 ? Math.max(128, Math.round(h * 0.34)) : 156); }
      function sgRoom(noScroll) {
        if (sgGlide) return;   // mid-glide the rects are in motion; measured again when it lands
        sg.style.maxHeight = '';
        // where the list's top settles (offsetTop ignores its little opening slide)
        var sTop = sg.offsetParent ? sg.offsetParent.getBoundingClientRect().top + sg.offsetTop : sg.getBoundingClientRect().top;
        var cap = parseFloat(getComputedStyle(sg).maxHeight) || 460;
        var want = Math.min(sg.scrollHeight, cap), need = sTop + want - sgFloor(), d = 0;
        if (need <= 4) return;
        if (!noScroll) {
          // never above the page's own scroll-padding (96px under the sticky header), so a later focus() doesn't nudge it
          var hdr = document.getElementById('hdr'), top = Math.max(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0, Math.min(hdr ? hdr.offsetHeight : 64, 64) + 18);
          d = Math.max(0, Math.min(need, form.getBoundingClientRect().top - top, document.documentElement.scrollHeight - window.innerHeight - window.scrollY));
          if (d > 4) {
            if (A.reduced) window.scrollBy(0, d);
            else {
              var goal = window.scrollY + d, t0 = Date.now(), last = NaN, still = 0;
              try { window.scrollBy({ top: d, behavior: 'smooth' }); } catch (e) { window.scrollBy(0, d); }
              // landed = at the goal, or still for a moment (the visitor took over); 'scrollend' can fire early, so poll
              sgGlide = setTimeout(function tick() {
                var y = window.scrollY; still = Math.abs(y - last) < 0.5 ? still + 1 : 0; last = y;
                if ((still >= 2 && (Math.abs(y - goal) < 2 || Date.now() - t0 > 600)) || Date.now() - t0 > 1800) sgLanded();
                else sgGlide = setTimeout(tick, 80);
              }, 80);
              return;
            }
          } else d = 0;
        }
        if (need - d > 4) sg.style.maxHeight = Math.max(176, Math.round(want - (need - d))) + 'px';
      }
      function sgLanded() {
        if (!sgGlide) return;
        clearTimeout(sgGlide); sgGlide = 0;
        if (sgOn) { sgRoom(true); sgZone(true); sgH = Math.round(sg.getBoundingClientRect().height); A.layout(); }
      }
      // marked as soon as it's open, or once the glide lands: a list sliding up past Luca is no reason for him to bolt
      // (Luca 2 fades out and back on a zone that lands on him, and his tour card went with it)
      function sgZone(on) { if (!on) sg.removeAttribute('data-luca-avoid'); else if (!sg.hasAttribute('data-luca-avoid')) sg.setAttribute('data-luca-avoid', ''); }
      function openSg(on) {
        on = !!on;
        sg.classList.toggle('is-open', on); inp.setAttribute('aria-expanded', on ? 'true' : 'false');
        hero.classList.toggle('has-sg', on);
        if (on) { sgRoom(); if (!sgGlide) sgZone(true); } else { sgZone(false); sg.style.maxHeight = ''; }
        var h = on ? Math.round(sg.getBoundingClientRect().height) : 0;
        if (on !== sgOn || Math.abs(h - sgH) > 8) { sgOn = on; sgH = h; if (!sgGlide) A.layout(); }
      }
      A.bindSuggest(inp, sg, { open: openSg, prefix: 'hsg', done: function () { openSg(false); } });
      el.querySelector('[data-form="hero-search"]').addEventListener('submit', function () { var p = sg.querySelector('.sg-item'); if (p) location.hash = p.getAttribute('href'); });
      function outside(e) { if (!e.target.closest('.hero__search')) openSg(false); }
      document.addEventListener('pointerdown', outside);
      // ask word rotator
      var word = el.querySelector('#ask-word'), words = ['lab reports', 'price per mg', 'shipping', 'vendors', 'bidding'], wi = 0, wt = 0;
      function rot() {
        if (!word.isConnected) return;
        if (A.reduced) { wi = (wi + 1) % words.length; word.textContent = words[wi]; wt = setTimeout(rot, 2600); return; }
        var cur = word.textContent, next = words[(wi + 1) % words.length];
        var del = setInterval(function () {
          if (!word.isConnected) return clearInterval(del);
          cur = cur.slice(0, -1); word.textContent = cur || '\u00a0';
          if (!cur) { clearInterval(del); wi = (wi + 1) % words.length; var k = 0; var typ = setInterval(function () { if (!word.isConnected) return clearInterval(typ); k++; word.textContent = next.slice(0, k); if (k >= next.length) { clearInterval(typ); wt = setTimeout(rot, 2400); } }, 70); }
        }, 34);
      }
      wt = setTimeout(rot, 2600);
      // ask form
      el.querySelector('[data-form="ask"]').addEventListener('submit', function (e) {
        e.preventDefault(); var q = el.querySelector('#ask-q').value.trim(); if (!q) { el.querySelector('#ask-q').focus(); return; }
        A.ask(q, el.querySelector('#ask-answer'));
      });
      // mini bid board loop
      var mb = el.querySelector('#minboard'), loop = miniBoard(mb);
      return { destroy: function () { stopTw(); clearTimeout(wt); loop(); document.removeEventListener('pointerdown', outside); clearTimeout(sgGlide); sgGlide = 0; if (sgOn) { sgOn = false; A.layout(); } } };
    }
  };

  function boardRow(c) {
    var s = A.cstats(c);
    return '<div class="brow" data-luca="compound:' + c.slug + '"><div class="brow__name"><b><a href="#/compound/' + c.slug + '">' + esc(c.name) + '</a></b><small>' + esc(c.category) + (c.trend ? ' · <span class="trend-up">+' + c.trend + '% interest</span>' : '') + '</small></div>' +
      '<div class="px">' + F.usd(s.min) + '<small>best $/mg</small></div>' + A.rangebar(s.min, s.max, A.allPmRange[0], Math.min(40, A.allPmRange[1])) +
      '<div class="cell"><small>Vendors</small>' + s.vendors + '</div><div class="cell keep"><small>In stock</small>' + s.stockVendors + '</div>' +
      '<div class="act"><button type="button" class="btn btn--xs btn--soft" data-act="adder" data-compound="' + c.slug + '">' + I('plus', 'i--sm') + 'Bid List</button></div></div>';
  }

  function tickerItems() {
    var out = [], bids = G.wins.feed({ limit: 10 }), coas = G.coas({ status: 'Verified', sort: 'purity' }).slice(0, 12), news = G.vendors().filter(function (v) { return v.badge; });
    var trends = G.data.trends || [];
    for (var i = 0; i < 10; i++) {
      var b = bids[i]; if (b) out.push('<span class="tk"><span class="k k--g">Bid won</span><b>' + esc(b.vendorName) + '</b>' + esc(b.items[0].compound + (b.items.length > 1 ? ' +' + (b.items.length - 1) : '')) + ' · ' + F.usd0(b.total) + ' · saved ' + Math.round(b.savedPct) + '%<span class="t">' + esc(F.ago(b.at)) + '</span></span>');
      var c = coas[i * 1]; if (c && i % 2 === 0) out.push('<span class="tk"><span class="k">COA posted</span><b>' + esc(c.compound) + '</b>' + F.pct(c.purity) + ' · ' + esc(c.lab) + '</span>');
      if (i === 3 && news[0]) out.push('<span class="tk"><span class="k k--a">New vendor</span><b>' + esc(news[1] ? news[1].name : news[0].name) + '</b>' + esc((news[1] || news[0]).region) + '</span>');
      if (i % 3 === 1 && trends[(i / 3) | 0]) { var tr = trends[(i / 3) | 0], ch = G.cheapest(tr.compound); out.push('<span class="tk"><span class="k k--g">↑ ' + tr.trend + '%</span><b>' + esc(tr.compound) + '</b>' + (ch ? 'from ' + F.mg(ch.price_mg) : 'interest') + '</span>'); }
    }
    return out.join('');
  }

  function miniBoard(root) {
    var items = [{ compound: 'BPC-157', size: '10mg', qty: 20 }, { compound: 'TB-500', size: '10mg', qty: 10 }];
    var m = G.bidList.match(items).vendors;
    if (m.length < 3) { items = [{ compound: 'BPC-157', size: '10mg', qty: 20 }]; m = G.bidList.match(items).vendors; }
    var picks = [m[0], m[Math.min(2, m.length - 1)], m[Math.min(5, m.length - 1)]].filter(Boolean);
    var shipping = [25, 18, 35];
    var cut = [0.11, 0.07, 0.16];   // each vendor's own offer, under its listed total
    var rows = picks.map(function (x, i) { var list = x.total + shipping[i]; return { v: x.vendor, list: list, total: list * (1 - cut[i]) }; });
    // show in arrival order (not price order)
    var order = [1, 2, 0].filter(function (i) { return rows[i]; });
    var bestIdx = rows.reduce(function (bi, r, i) { return r.total < rows[bi].total ? i : bi; }, 0);
    root.setAttribute('aria-label', 'Example: ' + rows.length + ' vendors send offers on BPC-157 and TB-500, each under its listed prices; lowest offer ' + F.usd(rows[bestIdx].total));
    root.innerHTML = '<div class="minboard__h"><span>Bid request · ' + items.map(function (i) { return esc(i.compound) + ' ' + i.size + ' × ' + i.qty; }).join(' + ') + '</span><span class="status status--open">Live</span></div>' +
      order.map(function (i) { var r = rows[i]; return '<div class="mbid is-hidden" data-i="' + i + '">' + A.ring(r.v.grey_score, 'xs') + '<div><b>' + esc(r.v.name) + (i === bestIdx ? '<span class="tagbest">Best value</span>' : '') + '</b><small>' + A.shipDays(r.v) + '<span class="mb-pay"> · ' + esc(A.payShort(r.v)) + '</span></small></div><div class="tot">' + F.usd0(r.total) + '<small><s>' + F.usd0(r.list) + '</s> listed</small></div></div>'; }).join('');
    A.observe(root);
    var els = root.querySelectorAll('.mbid'), t = [], alive = true;
    function run() {
      if (!alive || !root.isConnected) return;
      els.forEach(function (e) { e.classList.add('is-hidden'); e.classList.remove('is-best'); });
      els.forEach(function (e, k) { t.push(setTimeout(function () { e.classList.remove('is-hidden'); }, 500 + k * 900)); });
      t.push(setTimeout(function () { var b = root.querySelector('.mbid[data-i="' + bestIdx + '"]'); if (b) b.classList.add('is-best'); }, 500 + els.length * 900 + 400));
      t.push(setTimeout(run, 9000));
    }
    if (A.reduced) { els.forEach(function (e) { e.classList.remove('is-hidden'); }); var b = root.querySelector('.mbid[data-i="' + bestIdx + '"]'); if (b) b.classList.add('is-best'); }
    else {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); run(); } }, { threshold: 0.3 });
      io.observe(root);
    }
    return function () { alive = false; t.forEach(clearTimeout); };
  }

  /* =================== VENDORS =================== */
  var SORTS = { featured: 'Featured', score: 'Grey Score', name: 'Name A–Z', price: 'Lowest $/mg', purity: 'Best purity', ship: 'Fastest shipping', coas: 'Most COAs' };
  P.vendors = {
    title: 'Verified vendor list',
    render: function (p) {
      var regions = G.vendors().map(function (v) { return v.region; }).filter(function (r, i, a) { return a.indexOf(r) === i; }).sort();
      return '<section class="page-hero"><div class="wrap"><div class="page-hero__row"><div><span class="eyebrow" data-rv>' + G.vendors().length + ' vendors · demo data</span><h1 class="d-l" style="margin-top:16px" data-rv>Verified<br>vendor list</h1></div>' +
        '<p class="page-hero__side" data-rv>Vendors you can buy anything from, with trust and quality. Every score is built from testing, COA freshness and fulfilment.</p></div></div></section>' +
        '<section class="sec--top0" style="padding-bottom:clamp(72px,9vw,136px)"><div class="wrap">' +
        '<form class="filters" id="vf" onsubmit="return false" aria-label="Filter vendors">' +
        '<div class="fsheet" id="vsheet" aria-label="Vendor filters">' + A.sheetParts('Filter vendors', 'vsheet-go').head +
        sel('min', 'Grey Score', [['', 'All scores'], ['6.5', '6.5+ · Strong'], ['6', '6.0 and up'], ['5', '5.0 and up'], ['4', '4.0 and up']]) +
        sel('ship', 'Shipping', [['', 'All speeds'], ['3', '3–5 days'], ['5', '5–7 days'], ['7', '7–10 days'], ['ww', 'Ships worldwide']]) +
        sel('pay', 'Payments', [['', 'All methods'], ['Bank Wire', 'Bank wire'], ['USDT', 'USDT'], ['Bitcoin', 'Bitcoin (BTC)']]) +
        sel('coa', 'COA status', [['', 'All'], ['verified', 'All COAs verified'], ['pending', 'Has pending COAs'], ['5', '5+ COAs on file']]) +
        sel('region', 'Region', [['', 'All regions']].concat(regions.map(function (r) { return [r, r]; }))) +
        A.sheetParts('Filter vendors', 'vsheet-go').foot + '</div>' +
        '<label class="field field--q"><span>Search</span><span class="search-inp">' + I('search') + '<input class="inp" type="search" name="q" data-luca="search" placeholder="Vendor, compound or country" autocomplete="off"></span></label>' +
        '</form>' +
        '<div class="resbar"><div class="resbar__l"><span class="rescount" id="vcount" aria-live="polite"></span><span id="vchips" class="chipset"></span></div>' +
        '<div class="resbar__r">' + A.sheetBtn('vsheet') + '<label class="sortsel"><span class="lbl">Sort by</span><select class="sel" id="vsort" aria-label="Sort vendors"></select></label>' +
        '<div class="seg" role="group" aria-label="View"><button type="button" data-view="grid" aria-pressed="true" aria-label="Grid view">' + I('grid', 'i--sm') + '</button><button type="button" data-view="list" aria-pressed="false" aria-label="List view">' + I('rows', 'i--sm') + '</button></div></div></div>' +
        '<p class="micro featnote">Featured vendors first, then by Grey Score</p>' +
        '<div id="vres"></div><div class="more" id="vmore"></div>' +
        '</div></section>';
      function sel(n, l, opts) { return '<label class="field"><span>' + l + '</span><select class="sel" name="' + n + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join('') + '</select></label>'; }
    },
    mount: function (el, p) {
      var st = { min: p.min || p.minScore || '', ship: p.ship || (p.worldwide === 'true' || p.worldwide === true ? 'ww' : ''), pay: p.pay || '', coa: p.coa || '', region: p.region || '', q: p.q || '', compound: p.compound || '', sort: p.sort || '', view: p.view || 'grid', shown: 12 };
      var form = el.querySelector('#vf'), res = el.querySelector('#vres'), more = el.querySelector('#vmore'), cnt = el.querySelector('#vcount'), chips = el.querySelector('#vchips'), sortSel = el.querySelector('#vsort'), sheet = A.filterSheet(el);
      function syncForm() { ['min', 'ship', 'pay', 'coa', 'region', 'q'].forEach(function (k) { var f = form.elements[k]; if (f) f.value = st[k]; }); }
      function fillSort() {
        var c = st.compound ? G.compound(st.compound) : null, opts = Object.keys(SORTS).map(function (k) { return [k, k === 'price' && c ? 'Lowest $/mg · ' + c.name : SORTS[k]]; });
        sortSel.innerHTML = opts.map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join('');
        sortSel.value = st.sort || 'featured';
      }
      function compute() {
        var c = st.compound ? G.compound(st.compound) : null;
        var qc = st.q ? G.findCompound(st.q) : null;
        var ql = st.q.toLowerCase();
        var list = G.vendors().map(function (v) {
          var cl = null, comp = c || qc;
          if (comp) cl = v.listings.filter(function (l) { return l.compound === comp.name && l.in_stock; }).sort(function (a, b) { return a.price_mg - b.price_mg; })[0] || null;
          return { v: v, cl: cl };
        }).filter(function (x) {
          var v = x.v;
          if (st.min && v.grey_score < +st.min) return false;
          if (st.ship === 'ww' && !v.ships_worldwide) return false;
          if (st.ship && st.ship !== 'ww' && v.ship_days[0] !== +st.ship) return false;
          if (st.pay && v.payments.indexOf(st.pay) < 0) return false;
          if (st.coa === 'verified' && v.coa_pending > 0) return false;
          if (st.coa === 'pending' && !v.coa_pending) return false;
          if (st.coa === '5' && v.coa_count < 5) return false;
          if (st.region && v.region !== st.region) return false;
          if (c && !x.cl) return false;
          if (st.q) {
            if (qc) { if (!x.cl) return false; }
            else if (v.name.toLowerCase().indexOf(ql) < 0 && v.region.toLowerCase().indexOf(ql) < 0 && v.tagline.toLowerCase().indexOf(ql) < 0) return false;
          }
          return true;
        });
        var s = st.sort || 'featured';
        var by = {
          featured: function (a, b) { return (b.v.badge ? 1 : 0) - (a.v.badge ? 1 : 0) || b.v.grey_score - a.v.grey_score || a.v.rank - b.v.rank; },
          score: function (a, b) { return b.v.grey_score - a.v.grey_score || a.v.rank - b.v.rank; },
          name: function (a, b) { return a.v.name.localeCompare(b.v.name); },
          price: function (a, b) { return ((a.cl || {}).price_mg || a.v.min_price_mg || 99) - ((b.cl || {}).price_mg || b.v.min_price_mg || 99); },
          purity: function (a, b) { return (b.v.avg_purity || 0) - (a.v.avg_purity || 0); },
          ship: function (a, b) { return a.v.ship_days[0] - b.v.ship_days[0] || b.v.grey_score - a.v.grey_score; },
          coas: function (a, b) { return b.v.coa_count - a.v.coa_count; }
        };
        list.sort(by[s] || by.featured);
        return list;
      }
      function chipHTML() {
        var out = [], c = st.compound ? G.compound(st.compound) : null;
        if (c) out.push(['compound', 'Carries ' + c.name]);
        if (st.min) out.push(['min', 'Score ' + st.min + '+']);
        if (st.ship) out.push(['ship', st.ship === 'ww' ? 'Ships worldwide' : st.ship + '-day dispatch']);
        if (st.pay) out.push(['pay', st.pay]);
        if (st.coa) out.push(['coa', { verified: 'All COAs verified', pending: 'Pending COAs', '5': '5+ COAs' }[st.coa]]);
        if (st.region) out.push(['region', st.region]);
        if (st.q) out.push(['q', '“' + st.q + '”']);
        return out.map(function (x) { return '<span class="fchip">' + esc(x[1]) + '<button type="button" data-clear="' + x[0] + '" aria-label="Remove filter ' + esc(x[1]) + '">' + I('close') + '</button></span>'; }).join('') + (out.length > 1 ? '<button type="button" class="clearall" data-clear="all">Clear all</button>' : '');
      }
      function draw() {
        var list = compute(), n = list.length, shown = list.slice(0, st.shown);
        cnt.innerHTML = n + ' <span>' + (n === 1 ? 'vendor' : 'vendors') + ' found</span>';
        chips.innerHTML = chipHTML();
        el.querySelectorAll('[data-view]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.view === st.view ? 'true' : 'false'); });
        el.querySelector('.featnote').style.display = (st.sort || 'featured') === 'featured' && list.some(function (x) { return x.v.badge; }) ? '' : 'none';
        if (!n) {
          res.innerHTML = A.empty('No vendors match', 'Loosen a filter or two. Luca can also find the closest match and send your Bid List to every vendor that has it.', '<button type="button" class="btn btn--dark btn--sm" data-clear="all">Clear filters</button><button type="button" class="btn btn--soft btn--sm" data-luca-ask="Find vendors close to my filters">' + I('sparkle') + 'Ask Luca</button>');
        } else if (st.view === 'list') {
          res.innerHTML = '<div class="vlist__head" aria-hidden="true"><span>Rank</span><span>Vendor</span><span>Score</span><span>Shipping</span><span>Price</span><span>COAs</span><span>Purity</span><span></span></div><div class="vlist" role="list">' + shown.map(function (x) { return A.vendorRow(x.v, { listing: x.cl }); }).join('') + '</div>';
        } else {
          res.innerHTML = '<div class="grid g-3">' + shown.map(function (x, i) { return A.vendorCard(x.v, { i: i, listing: x.cl }); }).join('') + '</div>';
        }
        more.innerHTML = n > st.shown ? '<button type="button" class="btn btn--soft" data-more="1">Show ' + Math.min(12, n - st.shown) + ' more · ' + st.shown + ' of ' + n + '</button>' : (n > 12 ? '<span class="micro">Showing all ' + n + '</span>' : '');
        A.observe(res);
        sheet.count(['min', 'ship', 'pay', 'coa', 'region'].filter(function (k) { return st[k]; }).length, n, 'vendor');
        var q = {}; ['min', 'ship', 'pay', 'coa', 'region', 'q', 'compound', 'sort'].forEach(function (k) { if (st[k] && !(k === 'sort' && st[k] === 'featured')) q[k] = st[k]; }); if (st.view !== 'grid') q.view = st.view;
        A.replaceParams('vendors', q);
      }
      form.addEventListener('input', function (e) { var t = e.target; if (!t.name) return; st[t.name] = t.value.trim(); st.shown = 12; if (t.name === 'q' && st.q) { var c = G.findCompound(st.q); if (c && st.sort === '') st.sort = 'price'; } fillSort(); draw(); });
      form.addEventListener('change', function (e) { var t = e.target; if (t.tagName === 'SELECT') { st[t.name] = t.value; st.shown = 12; draw(); } });
      sortSel.addEventListener('change', function () { st.sort = sortSel.value; draw(); });
      el.addEventListener('click', function (e) {
        var c = e.target.closest('[data-clear]');
        if (c) { var k = c.dataset.clear; if (k === 'all') { ['min', 'ship', 'pay', 'coa', 'region', 'q', 'compound'].forEach(function (x) { st[x] = ''; }); } else st[k] = ''; st.shown = 12; syncForm(); fillSort(); draw(); return; }
        var v = e.target.closest('[data-view]'); if (v) { st.view = v.dataset.view; st.shown = st.view === 'list' ? 24 : 12; draw(); return; }
        if (e.target.closest('[data-more]')) { st.shown += 12; draw(); }
      });
      syncForm(); fillSort(); draw();
      return {
        destroy: function () { sheet.destroy(); },
        filter: function (params) {
          params = params || {};
          if (params.size && !(params.region || params.minScore || params.worldwide || params.ship || params.pay || params.coa)) return false;
          var onlySort = Object.keys(params).every(function (k) { return k === 'sort' || k === 'view'; });
          if (!onlySort) ['min', 'ship', 'pay', 'coa', 'region', 'q', 'compound', 'sort'].forEach(function (k) { st[k] = ''; });
          if ('compound' in params) st.compound = params.compound ? (G.compound(params.compound) || {}).slug || '' : '';
          if ('minScore' in params) st.min = params.minScore ? String(params.minScore) : '';
          if ('min' in params) st.min = params.min ? String(params.min) : '';
          if ('region' in params) st.region = params.region || '';
          if ('worldwide' in params) st.ship = params.worldwide ? 'ww' : (st.ship === 'ww' ? '' : st.ship);
          if ('ship' in params) st.ship = params.ship || '';
          if ('sort' in params) st.sort = params.sort || '';
          if ('q' in params || 'search' in params) st.q = params.q || params.search || '';
          if ('coa' in params) st.coa = params.coa || '';
          if ('pay' in params) st.pay = params.pay || '';
          if ('view' in params) st.view = params.view;
          st.shown = 12; syncForm(); fillSort(); draw();
          return true;
        }
      };
    }
  };

  /* =================== VENDOR =================== */
  P.vendor = {
    title: function (p) { var v = G.vendor(p.slug); return v ? v.name : 'Vendor'; },
    render: function (p) {
      var v = G.vendor(p.slug);
      if (!v) return notFound('Vendor not found', 'That vendor isn’t on The Grey. Browse the verified list instead.', '#/vendors', 'All vendors');
      var groups = {}, coas = A.vendorCoas(v);
      v.listings.forEach(function (l) { (groups[l.compound] = groups[l.compound] || []).push(l); });
      var tab = p.tab || 'overview';
      return '<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a class="back" href="#/vendors">' + I('arrowL', 'i--sm') + 'Back to all vendors</a><ol><li><a href="#/">Home</a></li><li><a href="#/vendors">Vendors</a></li><li aria-current="page">' + esc(v.name) + '</li></ol></nav></div>' +
        '<section style="padding-top:28px"><div class="wrap">' +
        '<div class="vhero" data-luca="vendor:' + v.slug + '">' +
        '<img class="vhero__img" src="img/bringing-markets-img.webp" alt="" data-depth=".3" loading="lazy">' +
        '<div class="vhero__main">' + A.avatar(v, 'avatar--lg') +
        '<h1 class="d-m">' + (function () { var w = v.name.split(' '), last = w.pop(); return (w.length ? esc(w.join(' ')) + ' ' : '') + '<span class="nowrap">' + esc(last) + '<span class="verified" title="Verified vendor">' + I('check') + '<span class="sr-only">Verified vendor</span></span></span>'; })() + '</h1>' +
        '<p class="vhero__tag">' + esc(v.tagline) + '</p>' +
        '<div class="vhero__facts"><span>' + I('pin') + 'Region: <b>' + esc(v.region) + '</b></span><span>' + I('shield') + 'Member since <b>' + esc(v.member_since) + '</b></span><span data-luca="ratings:' + v.slug + '" role="group" aria-label="Buyer ratings">' + A.stars(v.rating) + ' <b>' + v.rating.toFixed(1) + '</b> <span class="muted">(' + v.rating_count + ' ratings · illustrative)</span></span></div>' +
        '<div class="tiles"><div class="tile">' + I('globe') + '<b>Shipping</b><small>' + (v.ships_worldwide ? 'Worldwide from ' + esc(v.region) : esc(v.region) + ' region only') + '</small></div>' +
        '<div class="tile">' + I('clock') + '<b>Average shipping</b><small>' + A.shipDays(v) + ' · ' + v.on_time_pct + '% on time</small></div>' +
        '<div class="tile">' + I('card') + '<b>Payment methods</b><small>' + esc(v.payments) + '</small></div></div>' +
        '</div>' +
        '<div class="scorecard glass" data-luca="score:' + v.slug + '"><span class="scorecard__t">Grey Score</span>' + A.ring(v.grey_score, 'lg') + '<span class="scorecard__mini">' + A.ring(v.grey_score, 'sm') + '</span>' + A.band(v.grey_score) +
        '<div class="scorecard__rank"><span>Ranked</span><span><b>#' + v.rank + '</b> <span>of ' + G.vendors().length + ' vendors</span></span></div></div>' +
        '</div>' +
        '<div class="vactions"><div class="tabs" role="tablist" aria-label="Vendor sections">' +
        tabBtn('overview', 'Overview') + tabBtn('listings', 'Listings', v.listings.length) + tabBtn('coas', 'COAs', coas.length) + tabBtn('shipping', 'Shipping & payments') + '</div>' +
        '<div class="vactions__btns"><button type="button" class="btn btn--dark btn--sm" data-luca-ask="Is ' + esc(v.name) + ' legit? Summarise their testing and shipping.">' + I('sparkle') + 'Ask Luca</button>' +
        '<button type="button" class="btn btn--soft btn--sm" data-act="request-coa" data-vendor="' + v.slug + '">' + I('coa', 'i--sm') + 'Request COA</button>' +
        '<button type="button" class="btn btn--soft btn--sm" data-act="contact" data-vendor="' + v.slug + '">' + I('mail', 'i--sm') + 'Contact</button></div></div>' +
        '<div class="hair"></div>' +
        '<div id="vtab" style="padding:28px 0 clamp(72px,9vw,120px)"></div>' +
        '</div></section>';
      function tabBtn(k, l, n) { return '<button type="button" role="tab" id="tab-' + k + '" aria-controls="vtab" aria-selected="' + (k === tab) + '" tabindex="' + (k === tab ? 0 : -1) + '" data-tab="' + k + '"' + (n != null ? ' aria-label="' + l + ' (' + n + ')"' : '') + (k === 'coas' ? ' data-luca="coas:' + v.slug + '"' : '') + '>' + l + (n != null ? '<span class="ct">' + n + '</span>' : '') + '</button>'; }
    },
    mount: function (el, p) {
      var v = G.vendor(p.slug); if (!v) return;
      var panel = el.querySelector('#vtab'), tab = p.tab || 'overview', lq = '', stockOnly = false;
      var groups = [], gmap = {};
      v.listings.forEach(function (l) { if (!gmap[l.compound]) { gmap[l.compound] = []; groups.push(gmap[l.compound]); } gmap[l.compound].push(l); });
      groups.forEach(function (g) { g.sort(function (a, b) { return a.mg - b.mg; }); });
      groups.sort(function (a, b) { return (b.some(function (l) { return l.in_stock; }) ? 1 : 0) - (a.some(function (l) { return l.in_stock; }) ? 1 : 0) || a[0].compound.localeCompare(b[0].compound); });
      /* A-12: the tab row scrolls sideways on phones, with an edge fade until you reach the end */
      var tl = el.querySelector('[role="tablist"]');
      function fade() { tl.classList.toggle('is-scroll', tl.scrollWidth > tl.clientWidth + 2); tl.classList.toggle('at-end', tl.scrollLeft + tl.clientWidth >= tl.scrollWidth - 2); }
      tl.addEventListener('scroll', fade, { passive: true }); window.addEventListener('resize', fade);
      function show(k) {
        tab = k;
        el.querySelectorAll('[role="tab"]').forEach(function (b) { var on = b.dataset.tab === k; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
        var tb = el.querySelector('#tab-' + k);
        if (tb && tl.scrollWidth > tl.clientWidth + 2) { var a = tl.getBoundingClientRect(), b2 = tb.getBoundingClientRect(); tl.scrollTo({ left: tl.scrollLeft + (b2.left - a.left) - (a.width - b2.width) / 2, behavior: A.reduced ? 'auto' : 'smooth' }); }
        setTimeout(fade, 400);
        panel.setAttribute('aria-labelledby', 'tab-' + k); panel.setAttribute('role', 'tabpanel');
        panel.innerHTML = k === 'listings' ? listings() : k === 'coas' ? coaTab() : k === 'shipping' ? shipTab() : overview();
        panel.classList.remove('view-anim'); void panel.offsetWidth; panel.classList.add('view-anim');
        if (k === 'listings') bindListings();
        A.observe(panel);
        A.replaceParams('vendor', k === 'overview' ? { slug: v.slug } : { slug: v.slug, tab: k });
      }
      function overview() {
        var tot = v.score_dims.reduce(function (s, d) { return s + d.value * d.weight; }, 0);
        var seen = {}, cheap = v.listings.filter(function (l) { return l.in_stock; }).sort(function (a, b) { return a.price_mg - b.price_mg; }).filter(function (l) { if (seen[l.compound]) return false; seen[l.compound] = 1; return true; }).slice(0, 3);
        return '<div class="ov"><div class="panel" data-luca="score:' + v.slug + '"><div class="panel__h"><h2>Score breakdown</h2><span class="illus">Illustrative weights &amp; values</span></div>' +
          '<div class="dimgrid">' + v.score_dims.map(function (d, i) { return '<div class="dim" style="--i:' + i + '"><span class="dim__l"><b>' + esc(d.label) + '</b><small>' + Math.round(d.weight * 100) + '% weight</small></span><span class="dim__v">' + d.value.toFixed(1) + '<small> /10</small></span><span class="track"><span class="fill" style="--w:' + (d.value * 10) + '%;--c:' + A.scoreColor(d.value) + '"></span></span></div>'; }).join('') + '</div>' +
          '<p class="muted" style="font-size:13px;margin-top:22px">Weighted sum ≈ <b style="color:var(--ink)">' + tot.toFixed(1) + '</b>, published as Grey Score <b style="color:var(--ink)">' + F.score(v.grey_score) + '</b>. The score updates as the vendor submits new COAs and fulfils orders.</p></div>' +
          '<div style="display:grid;gap:20px;align-content:start"><div class="stats">' +
          stat('Avg purity', v.avg_purity ? F.pct(v.avg_purity, 2) : '—', 'Across ' + v.coa_count + ' COAs') +
          stat('COAs verified', v.coa_verified + '<span class="of"> / ' + v.coa_count + '</span>', v.coa_pending ? v.coa_pending + ' pending review' : 'All verified') +
          stat('Response time', '~' + v.response_hours + 'h', 'Median reply · illustrative') +
          stat('On-time shipping', v.on_time_pct + '%', v.orders_90d + ' orders in 90 days · illustrative') +
          '</div><div class="panel" style="padding:22px"><div class="panel__h" style="margin-bottom:14px"><h2 style="font-size:16px">Labs used</h2><span class="micro">' + v.labs.length + ' labs</span></div><div class="chipset">' + v.labs.map(function (l) { return '<span class="chip">' + I('flask', 'i--sm') + esc(l) + '</span>'; }).join('') + '</div></div>' +
          '</div></div>' +
          (cheap.length ? '<div class="toplist"><div class="panel__h"><div><span class="micro">Buy from ' + esc(v.name) + '</span><h2 style="margin-top:8px">Top listings · lowest $/mg</h2></div><button type="button" class="btn btn--soft btn--sm" data-tab-go="listings">All ' + v.listings.length + ' listings ' + I('arrow', 'i--go') + '</button></div>' +
            '<div class="listings">' + cheap.map(function (l, i) { return A.listingCard(gmap[l.compound], i, { pick: l.id }); }).join('') + '</div></div>' : '');
      }
      function stat(l, b, s) { return '<div class="stat"><small>' + l + '</small><b>' + b + '</b><span>' + s + '</span></div>'; }
      function listings() {
        return '<div class="panel" style="padding:clamp(18px,2.4vw,28px)"><div class="panel__h"><h2>Compound listings</h2><div class="toolbar__r"><label class="toggle"><input type="checkbox" id="lstock"' + (stockOnly ? ' checked' : '') + '>In stock only</label>' +
          '<span class="search-inp" style="width:min(280px,100%)">' + I('search') + '<input class="inp" id="lq" type="search" placeholder="Search compound name…" value="' + esc(lq) + '" aria-label="Search this vendor’s listings" style="height:42px"></span></div></div><div id="lgrid"></div></div>';
      }
      function drawListings() {
        var g = groups.filter(function (gr) {
          if (stockOnly && !gr.some(function (l) { return l.in_stock; })) return false;
          if (lq) { var qc = G.findCompound(lq); if (qc) return gr[0].compound === qc.name; return gr[0].compound.toLowerCase().indexOf(lq.toLowerCase()) >= 0; }
          return true;
        });
        var box = panel.querySelector('#lgrid');
        box.innerHTML = g.length ? '<div class="listings">' + g.map(function (gr, i) { return A.listingCard(gr, i); }).join('') + '</div><p class="micro" style="margin-top:22px">Showing ' + g.length + ' of ' + groups.length + ' compounds · ' + v.listings.length + ' listings</p>' :
          A.empty('Nothing listed for that', esc(v.name) + ' doesn’t list a match. Compare every vendor who does.', '<a class="btn btn--dark btn--sm" href="#/compounds">Browse compounds</a>');
        A.observe(box);
      }
      function bindListings() {
        drawListings();
        panel.querySelector('#lq').addEventListener('input', function (e) { lq = e.target.value.trim(); drawListings(); });
        panel.querySelector('#lstock').addEventListener('change', function (e) { stockOnly = e.target.checked; drawListings(); });
      }
      function coaTab() {
        var cs = A.vendorCoas(v).slice().sort(function (a, b) { return b.purity - a.purity; });
        return '<div class="panel__h" style="margin-bottom:18px"><h2 style="font:600 22px/1.1 var(--display);text-transform:uppercase;letter-spacing:-.02em">' + cs.length + ' lab reports</h2><span class="muted" style="font-size:13.5px">Each COA covers one lot. Tap a report to read it.</span></div>' +
          (cs.length ? '<div class="grid g-3">' + cs.map(A.coaCard).join('') + '</div>' : A.empty('No COAs yet', 'This vendor hasn’t posted third-party reports yet. You can request one.', '<button type="button" class="btn btn--dark btn--sm" data-act="request-coa" data-vendor="' + v.slug + '">Request a COA</button>'));
      }
      function shipTab() {
        return '<div class="split"><div class="panel"><div class="panel__h"><h2>Shipping</h2>' + (v.ships_worldwide ? '<span class="chip chip--green">' + I('globe', 'i--sm') + 'Ships worldwide</span>' : '<span class="chip">' + I('pin', 'i--sm') + 'Regional</span>') + '</div>' +
          '<dl class="kv"><div><dt>Ships from</dt><dd>' + esc(v.region) + '</dd></div><div><dt>Ships to</dt><dd>' + (v.ships_worldwide ? 'Worldwide' : esc(v.ships_to)) + '</dd></div><div><dt>Average dispatch to delivery</dt><dd>' + A.shipDays(v) + '</dd></div><div><dt>On-time rate · 90 days</dt><dd>' + v.on_time_pct + '% <span class="illus">Illustrative</span></dd></div><div><dt>Tracking</dt><dd>Provided on every order</dd></div></dl></div>' +
          '<div class="panel"><div class="panel__h"><h2>Payments accepted</h2></div><div class="paylist">' + A.payments(v).map(function (pm) { return '<span>' + I(pm === 'Bank Wire' ? 'building' : 'card', 'i--sm') + esc(pm) + '</span>'; }).join('') + '</div>' +
          '<p class="note" style="margin-top:20px">' + I('info') + '<span>Shown as the methods this vendor accepts. Payment is arranged directly with the vendor when a bid is accepted or an order is confirmed; The Grey never holds funds in this preview.</span></p></div></div>';
      }
      el.querySelector('[role="tablist"]').addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); });
      el.querySelector('[role="tablist"]').addEventListener('keydown', function (e) {
        var tabs = Array.prototype.slice.call(el.querySelectorAll('[role="tab"]')), i = tabs.indexOf(document.activeElement);
        if (i < 0) return; var n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -9; if (n === -9) return;
        e.preventDefault(); n = (n + tabs.length) % tabs.length; tabs[n].focus(); show(tabs[n].dataset.tab);
      });
      panel.addEventListener('click', function (e) { var b = e.target.closest('[data-tab-go]'); if (b) { show(b.dataset.tabGo); el.querySelector('.vactions').scrollIntoView({ behavior: A.reduced ? 'auto' : 'smooth', block: 'start' }); } });
      show(tab); fade();
      return {
        destroy: function () { window.removeEventListener('resize', fade); },
        tab: show,
        filter: function (params) { if (params && (params.compound || params.q)) { var c = G.compound(params.compound || params.q); lq = c ? c.name : params.q; show('listings'); return true; } return false; }
      };
    }
  };

  /* =================== COMPOUNDS =================== */
  var CATS = ['Metabolic', 'Repair', 'GH axis', 'Neuro', 'Longevity', 'Immune', 'Endocrine', 'Melanocortin'];
  P.compounds = {
    title: 'Compounds · market board',
    render: function () {
      var counts = {}; G.compounds().forEach(function (c) { counts[c.category] = (counts[c.category] || 0) + 1; });
      return '<section class="page-hero"><div class="wrap"><div class="page-hero__row"><div><span class="eyebrow" data-rv>The market board</span><h1 class="d-l" style="margin-top:16px" data-rv>' + G.compounds().length + ' compounds.<br>Every offer compared.</h1></div>' +
        '<p class="page-hero__side" data-rv>Best price per mg, the spread across vendors, stock and the best verified purity for every research compound on The Grey.</p></div></div></section>' +
        '<section style="padding-bottom:clamp(72px,9vw,136px)"><div class="wrap">' +
        '<div class="toolbar" style="margin-bottom:24px"><div class="cats" role="group" aria-label="Category"><button type="button" class="pick" data-cat="" aria-pressed="true">All <span class="ct">' + G.compounds().length + '</span></button>' + CATS.map(function (c) { return counts[c] ? '<button type="button" class="pick" data-cat="' + esc(c) + '" aria-pressed="false">' + esc(c) + ' <span class="ct">' + counts[c] + '</span></button>' : ''; }).join('') + '</div></div>' +
        '<div class="toolbar" style="margin-bottom:22px"><div class="toolbar__l"><span class="search-inp" style="width:min(360px,100%)">' + I('search') + '<input class="inp" type="search" id="cq" data-luca="search" placeholder="Search compounds (try “reta”, “tb500”)" aria-label="Search compounds"></span><span class="rescount" id="ccount" aria-live="polite"></span></div>' +
        '<label class="sortsel"><span class="lbl">Sort by</span><select class="sel" id="csort"><option value="trend">Trending</option><option value="price">Lowest $/mg</option><option value="vendors">Most vendors</option><option value="purity">Best purity</option><option value="name">A–Z</option></select></label></div>' +
        '<div id="cres"></div></div></section>';
    },
    mount: function (el, p) {
      var st = { cat: p.cat || '', q: p.q || '', sort: p.sort || 'trend' };
      var res = el.querySelector('#cres');
      el.querySelector('#cq').value = st.q; el.querySelector('#csort').value = st.sort;
      function draw() {
        el.querySelectorAll('[data-cat]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.cat === st.cat ? 'true' : 'false'); });
        var qcs = st.q ? G.findCompounds(st.q).map(function (f) { return f.compound; }) : null;
        var list = G.compounds().filter(function (c) {
          if (st.cat && c.category !== st.cat) return false;
          if (st.q) return (qcs && qcs.indexOf(c) >= 0) || c.name.toLowerCase().indexOf(st.q.toLowerCase()) >= 0 || c.category.toLowerCase().indexOf(st.q.toLowerCase()) >= 0;
          return true;
        }).map(function (c) { return { c: c, s: A.cstats(c) }; });
        var by = { trend: function (a, b) { return (b.c.trend || 0) - (a.c.trend || 0) || b.s.vendors - a.s.vendors; }, price: function (a, b) { return a.s.min - b.s.min; }, vendors: function (a, b) { return b.s.vendors - a.s.vendors; }, purity: function (a, b) { return (b.s.bestPurity || 0) - (a.s.bestPurity || 0); }, name: function (a, b) { return a.c.name.localeCompare(b.c.name); } };
        list.sort(by[st.sort]);
        el.querySelector('#ccount').innerHTML = list.length + ' <span>compounds</span>';
        res.innerHTML = list.length ? '<div class="grid g-3">' + list.map(function (x, i) { return ccard(x.c, x.s, i); }).join('') + '</div>' : A.empty('No compound matches', 'Try a shorter name or an alias like “reta”, “tirz”, “bpc” or “mt2”.', '<button type="button" class="btn btn--dark btn--sm" data-reset="1">Show all compounds</button>');
        A.observe(res);
        var q = {}; if (st.cat) q.cat = st.cat; if (st.q) q.q = st.q; if (st.sort !== 'trend') q.sort = st.sort; A.replaceParams('compounds', q);
      }
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-cat]'); if (b) { st.cat = b.dataset.cat; draw(); } if (e.target.closest('[data-reset]')) { st.cat = ''; st.q = ''; el.querySelector('#cq').value = ''; draw(); } });
      el.querySelector('#cq').addEventListener('input', function (e) { st.q = e.target.value.trim(); draw(); });
      el.querySelector('#csort').addEventListener('change', function (e) { st.sort = e.target.value; draw(); });
      draw();
      return { filter: function (params) { if (params.category || params.cat) st.cat = params.category || params.cat; if (params.q || params.search) { st.q = params.q || params.search; el.querySelector('#cq').value = st.q; } if (params.sort) { st.sort = params.sort === 'score' ? 'purity' : params.sort; el.querySelector('#csort').value = st.sort; } draw(); return true; } };
    }
  };
  function ccard(c, s, i) {
    return '<article class="ccard" data-luca="compound:' + c.slug + '" data-rv style="--i:' + (i % 3) + '">' +
      '<div class="ccard__top"><span class="micro">' + esc(c.category) + '</span>' + trendLabel(c) + '</div>' +
      '<h3><a href="#/compound/' + c.slug + '">' + esc(c.name) + '</a></h3><p>' + esc(c.description) + '</p>' +
      '<div class="ccard__px"><div class="from"><small>Best price in stock</small><b>' + F.usd(s.min) + '<small>/mg</small></b></div><span class="micro">avg ' + F.usd(s.avg) + '</span></div>' +
      A.rangebar(s.min, s.max, A.allPmRange[0], Math.min(40, A.allPmRange[1])) +
      '<div class="ccard__stats"><div><small>Vendors</small><b>' + s.vendors + '</b></div><div><small>In stock</small><b>' + s.stockVendors + '</b></div><div><small>Best purity</small><b class="' + (s.bestPurity >= 99 ? 'green' : '') + '">' + (s.bestPurity ? F.pct(s.bestPurity) : '—') + '</b></div></div>' +
      '<div class="ccard__acts"><a class="btn btn--soft btn--sm" href="#/compound/' + c.slug + '">Compare offers</a><button type="button" class="btn btn--dark btn--sm" data-act="adder" data-compound="' + c.slug + '">' + I('plus', 'i--sm') + 'Bid List</button></div>' +
      '</article>';
  }

  /* =================== COMPOUND =================== */
  P.compound = {
    title: function (p) { var c = G.compound(p.slug); return c ? c.name : 'Compound'; },
    render: function (p) {
      var c = G.compound(p.slug);
      if (!c) return notFound('Compound not found', 'We couldn’t find that compound. Browse the full market board instead.', '#/compounds', 'All compounds');
      var s = A.cstats(c);
      return '<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a class="back" href="#/compounds">' + I('arrowL', 'i--sm') + 'Market board</a><ol><li><a href="#/">Home</a></li><li><a href="#/compounds">Compounds</a></li><li aria-current="page">' + esc(c.name) + '</li></ol></nav></div>' +
        '<section class="page-hero" data-luca="compound:' + c.slug + '"><div class="wrap"><div class="chero"><div>' +
        '<span class="eyebrow" data-rv>' + esc(c.category) + ' · research compound' + (c.trend ? ' · <span class="green">+' + c.trend + '% interest</span>' : '') + '</span>' +
        '<h1 class="d-l" style="margin-top:16px" data-rv>' + esc(c.name) + '</h1><p class="lede" data-rv>' + esc(c.description) + '</p>' +
        '<div class="hero__cta" data-rv style="margin-top:28px"><button type="button" class="btn btn--dark" data-act="adder" data-compound="' + c.slug + '">' + I('plus', 'i--sm') + 'Add to Bid List</button>' +
        '<button type="button" class="btn btn--line" data-luca-ask="Which vendor has the best testing for ' + esc(c.name) + '?">' + I('sparkle', 'i--sm') + 'Ask Luca who tests best</button></div></div>' +
        '<div class="chero__stats" data-rv>' + stat('Best $/mg', F.usd(s.min)) + stat('Average', F.usd(s.avg)) + stat('Vendors', s.vendors) + stat('In stock', s.stockVendors + '<small class="of"> vendors</small>') + stat('Best purity', s.bestPurity ? F.pct(s.bestPurity) : '—') + stat('COAs', s.coas.length) + '</div>' +
        '</div></div></section>' +
        '<section style="padding-bottom:clamp(60px,7vw,100px)"><div class="wrap">' +
        '<div class="dist" data-rv data-luca-figure="scatter" data-luca-label="Price against Grey Score: each dot is an in-stock offer. Further left is cheaper, higher is more trusted."><div class="dist__h"><div><span class="micro">Price vs. Grey Score</span><p class="muted" style="font-size:13px;margin-top:4px">Every in-stock offer. Further left is cheaper; higher is more trusted. The darker dashed line is Grey Score 5.0, the floor for sending a list out to bid. Tap a dot to jump to the offer.</p></div><span class="chip chip--line" id="dsize"></span></div><div id="dplot" style="position:relative"></div></div>' +
        '<div class="toolbar" style="margin-top:34px"><div class="toolbar__l"><div class="seg" role="group" aria-label="Vial size" id="osize">' + ['all'].concat(c.sizes).map(function (z) { return '<button type="button" data-size="' + z + '" aria-pressed="' + (z === 'all') + '">' + (z === 'all' ? 'All sizes' : z) + '</button>'; }).join('') + '</div>' +
        '<div class="seg" role="group" aria-label="Sort offers" id="osort"><button type="button" data-sort="price" aria-pressed="true">Best price</button><button type="button" data-sort="purity" aria-pressed="false">Best tested</button><button type="button" data-sort="score" aria-pressed="false">Grey Score</button><button type="button" data-sort="ship" aria-pressed="false">Fastest</button></div></div>' +
        '<div class="toolbar__r"><label class="toggle"><input type="checkbox" id="ostock" checked>In stock</label><label class="toggle"><input type="checkbox" id="oww">Ships worldwide</label>' +
        '<select class="sel" id="oto" aria-label="Ships to" style="height:40px;width:auto;font-size:13px"><option value="">Ships to: anywhere</option>' + G.countries().map(function (x) { return '<option value="' + esc(x) + '">Ships to ' + esc(x) + '</option>'; }).join('') + '</select>' +
        '<select class="sel" id="omin" aria-label="Minimum Grey Score" style="height:40px;width:auto;font-size:13px"><option value="">Any score</option><option value="6.5">6.5+</option><option value="6">6.0+</option><option value="5">5.0+</option></select></div></div>' +
        '<div class="ohead" aria-hidden="true"><span>Vendor</span><span>$/mg</span><span>Per vial</span><span>MOQ</span><span>Lab report</span><span class="c-ship">Shipping</span><span style="text-align:right">Qty · add</span></div>' +
        '<div class="offers" id="offers" aria-live="polite"></div>' +
        '</div></section>' +
        (s.coas.length ? '<section style="padding-bottom:clamp(72px,9vw,136px)"><div class="wrap">' + A.secHead('Lab reports for<br>' + esc(c.name), '<span>' + s.coas.length + ' COAs from ' + Object.keys(s.coas.reduce(function (o, x) { o[x.lab] = 1; return o; }, {})).length + ' labs.</span><a class="btn btn--soft btn--sm" href="#/coas?compound=' + c.slug + '">Open in COA library</a>', { cls: 'd-m' }) +
          '<div class="grid g-3">' + s.coas.slice().sort(function (a, b) { return b.purity - a.purity; }).slice(0, 6).map(A.coaCard).join('') + '</div></div></section>' : '');
      function stat(l, b) { return '<div class="stat"><small>' + l + '</small><b>' + b + '</b></div>'; }
    },
    mount: function (el, p) {
      var c = G.compound(p.slug); if (!c) return;
      var st = { size: p.size || 'all', sort: p.sort || 'price', stock: true, ww: p.worldwide === 'true', min: p.minScore || '', to: p.to || '', shown: 12 };
      var box = el.querySelector('#offers'), plot = el.querySelector('#dplot'), plotTip = null;
      /* "Best tested" follows Grey.bestTested: vendors whose lab results The Grey verified for this compound come first,
         best purity first (then the freshest report). After them: COAs pending review (by purity), then vendor-reported
         reports (freshest first), then offers with none, each by Grey Score. A vendor with no verified COA never leads. */
      var tested = {};
      (G.bestTested ? G.bestTested(c, 99) : []).forEach(function (x, i) { if (x.vendor && !(x.vendor.slug in tested)) tested[x.vendor.slug] = i; });
      function tier(l) { return l.vendor_slug in tested ? 0 : G.bestCoa(l) ? 1 : l.coa ? 2 : 3; }
      function age(l) { return l.coa_age_months == null ? 99 : l.coa_age_months; }
      function byTested(a, b) {
        var ta = tier(a), tb = tier(b);
        if (ta !== tb) return ta - tb;
        if (ta === 0 && tested[a.vendor_slug] !== tested[b.vendor_slug]) return tested[a.vendor_slug] - tested[b.vendor_slug];
        if (ta === 1) { var pa = G.bestCoa(a).purity, pb = G.bestCoa(b).purity; if (pa !== pb) return pb - pa; }
        return (b.in_stock - a.in_stock) || (age(a) - age(b)) || (b.grey_score - a.grey_score) || (a.price_mg - b.price_mg);
      }
      function rows() {
        var ls = G.listings({ compound: c, size: st.size === 'all' ? null : st.size, inStock: st.stock, worldwide: st.ww, minScore: st.min ? +st.min : null, sort: st.sort === 'purity' ? 'price' : st.sort });
        if (st.sort === 'purity') ls = ls.slice().sort(byTested);
        if (st.to) ls = ls.filter(function (l) { var v = G.vendor(l.vendor_slug); return v && (v.ships_worldwide || v.region === st.to); });
        return ls;
      }
      var flags = {}, SORT_WORD = { price: 'price', purity: 'testing', score: 'Grey Score', ship: 'shipping speed' };
      function row(l, i) {
        var v = G.vendor(l.vendor_slug), coa = G.bestCoa(l), fl = '';
        if (l === flags.price) fl += '<span class="flag">Best price</span>';
        if (l === flags.tested) fl += '<span class="flag flag--dark">Best tested</span>';
        if (l === flags.score && l !== flags.price) fl += '<span class="flag" style="background:#EEF0FB;color:#3A4AA8">Top score</span>';
        if (l.under_review) fl += '<span class="flag flag--amber">Under review</span>';
        return '<div class="orow' + (l === flags.price ? ' is-best' : '') + (l.in_stock ? '' : ' is-out') + '" data-luca="listing:' + esc(l.id) + '" id="o-' + esc(l.id.replace(/[^a-z0-9]/gi, '-')) + '" data-rv style="--i:' + Math.min(i, 6) + '">' +
          '<div class="orow__v">' + A.ring(v.grey_score, 'xs') + '<div><b><a href="#/vendor/' + v.slug + '?tab=listings" data-luca="vendor:' + v.slug + '">' + esc(v.name) + '</a></b><small>' + esc(l.size) + ' · ' + esc(v.region) + (v.ships_worldwide ? ' · worldwide' : '') + '</small>' + (fl ? '<div class="flags">' + fl + '</div>' : '') + '</div></div>' +
          '<div><span class="lbl-m">$/mg</span><span class="pmg">' + F.usd(l.price_mg) + '</span></div>' +
          '<div class="pv"><span class="lbl-m">Per vial</span>' + F.usd(l.price_vial) + '<small>' + (l.in_stock ? 'In stock' : 'Out of stock') + '</small></div>' +
          '<div class="pv"><span class="lbl-m">MOQ</span>' + esc(A.moq(l)) + '</div>' +
          '<div class="cl"><span class="lbl-m">Lab report</span>' + (coa ? '<b class="' + (coa.purity >= 99 ? 'green' : '') + '">' + F.pct(coa.purity) + '</b> · ' + esc(coa.lab) + '<small>' + esc(coa.status) + ' · ' + esc(A.coaMonth(l)) + '</small>' : l.coa ? '<span>Vendor report · ' + esc(l.coa) + '</span><small>Not uploaded yet · <button type="button" class="inlink" data-act="request-coa" data-vendor="' + v.slug + '">Request it</button></small>' : '<span class="muted">No COA on file</span><small><button type="button" class="inlink" data-act="request-coa" data-vendor="' + v.slug + '">Request one</button> from the vendor</small>') + '</div>' +
          '<div class="pv c-ship"><span class="lbl-m">Shipping</span>' + esc(l.ship) + '<small>' + A.shipDays(v) + ' delivery</small></div>' +
          '<div class="orow__acts" data-scope>' + A.qty(Math.max(1, l.moq_n), 1, true) + '<button type="button" class="btn btn--dark btn--xs" data-act="bl-add" data-listing="' + esc(l.id) + '">' + I('plus', 'i--sm') + 'Bid List</button><button type="button" class="btn btn--soft btn--xs" data-act="cart-add" data-listing="' + esc(l.id) + '"' + (l.in_stock ? '' : ' disabled') + ' aria-label="Add ' + esc(v.name + ' ' + l.compound + ' ' + l.size) + ' to cart">' + I('bag', 'i--sm') + 'Cart</button></div>' +
          '</div>';
      }
      function draw() {
        ['osize', 'osort'].forEach(function (id) { el.querySelectorAll('#' + id + ' button').forEach(function (b) { b.setAttribute('aria-pressed', (b.dataset.size || b.dataset.sort) === (id === 'osize' ? st.size : st.sort) ? 'true' : 'false'); }); });
        var all = rows();
        var inS = all.filter(function (l) { return l.in_stock; });
        flags = {
          price: inS.slice().sort(function (a, b) { return a.price_mg - b.price_mg; })[0],
          tested: inS.filter(function (l) { return tier(l) === 0; }).sort(byTested)[0],
          score: inS.slice().sort(function (a, b) { return b.grey_score - a.grey_score; })[0]
        };
        var ls = all.slice(0, st.shown);
        /* the flagged offers are never out of sight: when one sits further down than the first rows, it is pinned
           under them (Orion Lab Supply's 5mg BPC-157, the best tested, is #36 of 38 by price) */
        var pins = all.length > st.shown ? [flags.tested, flags.score, flags.price].filter(function (l, i, a) { return l && ls.indexOf(l) < 0 && a.indexOf(l) === i; }) : [];
        box.innerHTML = ls.length ? ls.map(row).join('') +
          (pins.length ? '<div class="opins" role="group" aria-label="Flagged offers further down the list"><p class="opins__h"><span class="micro">Kept in view</span><span>By ' + SORT_WORD[st.sort] + (pins.length > 1 ? ' they rank ' : ' it ranks ') + pins.map(function (l) { return '#' + (all.indexOf(l) + 1); }).join(' and ') + ' of ' + all.length + '.</span></p>' + pins.map(function (l, i) { return row(l, ls.length + i); }).join('') + '</div>' : '') +
          (all.length > st.shown ? '<div class="more"><button type="button" class="btn btn--soft" data-omore="1">Show all ' + all.length + ' offers</button></div>' : '') : A.empty('No offers match', 'Loosen the filters, or post a Bid List and let vendors come to you.', '<button type="button" class="btn btn--dark btn--sm" data-act="adder" data-compound="' + c.slug + '">Add to Bid List</button>');
        A.observe(box);
        drawPlot(inS, flags.tested || flags.score || flags.price);
        var q = { slug: c.slug }; if (st.size !== 'all') q.size = st.size; if (st.sort !== 'price') q.sort = st.sort; if (st.to) q.to = st.to; A.replaceParams('compound', q);
      }
      /* hot: the offer the list flags first (best tested, else top score, else best price). Its dot is drawn last, a touch
         larger, and carries data-luca-hot, so "explain this chart" hovers the pick the list recommends */
      function drawPlot(ls, hot) {
        plotTip = null;
        el.querySelector('#dsize').textContent = (st.size === 'all' ? 'All sizes' : st.size) + ' · ' + ls.length + ' offers';
        if (!ls.length) { plot.innerHTML = '<p class="muted" style="padding:30px 0;text-align:center">No in-stock offers with these filters.</p>'; return; }
        var W = Math.max(300, Math.round(plot.clientWidth || 1000)), H = W < 600 ? 170 : 200, L0 = 34, xs = ls.map(function (l) { return l.price_mg; }), lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs); if (hi - lo < 0.5) { lo -= 0.5; hi += 0.5; }
        var pad = 0.06 * (hi - lo);
        lo -= pad; hi += pad;
        var X = function (v) { return L0 + 8 + (v - lo) / (hi - lo) * (W - L0 - 16); }, Y = function (s) { return H - 12 - (Math.max(2.5, Math.min(7.5, s)) - 2.5) / 5 * (H - 26); };
        var ticks = [], step = (hi - lo) > 12 ? 4 : (hi - lo) > 5 ? 2 : (hi - lo) > 2 ? 1 : 0.5;
        if (W < 600 && (hi - lo) / step > 6) step *= 2;
        for (var t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(t);
        plot.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + (H + 22) + '" width="100%" height="' + (H + 22) + '" style="display:block;overflow:visible">' +
          [3, 5, 7].map(function (g) { return '<line x1="' + L0 + '" x2="' + W + '" y1="' + Y(g).toFixed(1) + '" y2="' + Y(g).toFixed(1) + '" stroke="rgba(35,35,35,' + (g === 5 ? '.34' : '.08') + ')" stroke-dasharray="' + (g === 5 ? '6 4' : '3 4') + '"/><text x="' + (L0 - 8) + '" y="' + (Y(g) + 4).toFixed(1) + '" font-size="11" text-anchor="end" fill="' + (g === 5 ? '#63625E' : '#8A8984') + '" font-family="Inter" style="font-variant-numeric:tabular-nums">' + g.toFixed(1) + '</text>'; }).join('') +
          '<text x="0" y="10" font-size="10" fill="#8A8984" font-family="Inter" letter-spacing="1">SCORE</text>' +
          ticks.map(function (t) { return '<line x1="' + X(t).toFixed(1) + '" x2="' + X(t).toFixed(1) + '" y1="0" y2="' + H + '" stroke="rgba(35,35,35,.06)" vector-effect="non-scaling-stroke"/><text x="' + X(t).toFixed(1) + '" y="' + (H + 16) + '" font-size="11" text-anchor="middle" fill="#63625E" font-family="Inter" style="font-variant-numeric:tabular-nums">$' + t.toFixed(step < 1 ? 1 : 0) + '</text>'; }).join('') +
          ls.filter(function (l) { return l !== hot; }).concat(hot && ls.indexOf(hot) >= 0 ? [hot] : []).map(function (l) { return '<circle class="dot' + (l === hot ? ' is-hot' : '') + '"' + (l === hot ? ' data-luca-hot' : '') + ' data-spot="' + esc(A.spotTokens(l.id, l.vendor_slug, l.vendor, l.vendor + ' ' + l.size)) + '" data-id="' + esc(l.id) + '" cx="' + X(l.price_mg).toFixed(1) + '" cy="' + Y(l.grey_score).toFixed(1) + '" r="6" fill="' + A.scoreColor(l.grey_score) + '" fill-opacity=".85" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke" tabindex="0" role="button" aria-label="' + esc(l.vendor + ', ' + l.size + ', ' + F.mg(l.price_mg) + ', Grey Score ' + F.score(l.grey_score)) + '"/>'; }).join('') +
          '</svg><div class="dist__tip" id="dtip"></div>';
        var tip = plot.querySelector('#dtip'), svg = plot.querySelector('svg');
        function showTip(dot) {
          var l = G.listing(dot.dataset.id); if (!l) return;
          var r = svg.getBoundingClientRect(), pr = plot.getBoundingClientRect(), cx = +dot.getAttribute('cx') / W * r.width + r.left - pr.left, cy = +dot.getAttribute('cy') / (H + 22) * r.height + r.top - pr.top;
          tip.innerHTML = '<b>' + esc(l.vendor) + '</b><br>' + esc(l.size) + ' · ' + F.mg(l.price_mg) + ' · score ' + F.score(l.grey_score);
          tip.style.left = Math.max(70, Math.min(pr.width - 70, cx)) + 'px'; tip.style.top = cy + 'px'; tip.classList.add('is-on');
        }
        plotTip = { show: showTip, hide: function () { tip.classList.remove('is-on'); } };
      }
      // one set of listeners for the plot (it is redrawn on every filter change; listeners used to pile up per draw)
      function rowId(d) { return 'o-' + d.dataset.id.replace(/[^a-z0-9]/gi, '-'); }
      function jump(d) { if (!document.getElementById(rowId(d)) && st.shown < 999) { st.shown = 999; draw(); } var rw = document.getElementById(rowId(d)); if (rw) { rw.scrollIntoView({ behavior: A.reduced ? 'auto' : 'smooth', block: 'center' }); rw.animate && rw.animate([{ boxShadow: '0 0 0 0 rgba(47,168,102,.0)' }, { boxShadow: '0 0 0 6px rgba(47,168,102,.25)' }, { boxShadow: '0 0 0 0 rgba(47,168,102,0)' }], { duration: 1400 }); } }
      plot.addEventListener('pointerover', function (e) { var d = e.target.closest('.dot'); if (d && plotTip) plotTip.show(d); });
      plot.addEventListener('pointerout', function (e) { if (e.target.closest('.dot') && plotTip) { plotTip.hide(); var lit = plot.querySelector('.dot.is-lit'); if (lit) plotTip.show(lit); } });
      plot.addEventListener('focusin', function (e) { var d = e.target.closest('.dot'); if (d && plotTip) plotTip.show(d); });
      plot.addEventListener('focusout', function () { if (plotTip) plotTip.hide(); });
      plot.addEventListener('click', function (e) { var d = e.target.closest('.dot'); if (d) jump(d); });
      plot.addEventListener('keydown', function (e) { var d = e.target.closest('.dot'); if (d && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); jump(d); } });
      box.addEventListener('click', function (e) { if (e.target.closest('[data-omore]')) { st.shown = 999; draw(); } });
      el.querySelector('#osize').addEventListener('click', function (e) { var b = e.target.closest('[data-size]'); if (b) { st.size = b.dataset.size; draw(); } });
      el.querySelector('#osort').addEventListener('click', function (e) { var b = e.target.closest('[data-sort]'); if (b) { st.sort = b.dataset.sort; draw(); } });
      el.querySelector('#ostock').addEventListener('change', function (e) { st.stock = e.target.checked; draw(); });
      el.querySelector('#oww').addEventListener('change', function (e) { st.ww = e.target.checked; draw(); });
      el.querySelector('#omin').addEventListener('change', function (e) { st.min = e.target.value; draw(); });
      el.querySelector('#oto').addEventListener('change', function (e) { st.to = e.target.value; draw(); });
      el.querySelector('#oww').checked = st.ww; el.querySelector('#omin').value = st.min; el.querySelector('#oto').value = st.to;
      draw();
      return {
        /* GreyPage.spotlight hook: a lit dot shows its tooltip until the spotlight clears */
        spotlight: function (key, id, els) {
          if (key !== 'scatter' || !plotTip || !els[0]) return null;
          plotTip.show(els[0]);
          return function () { if (plotTip) plotTip.hide(); };
        },
        filter: function (params) {
          if (params.compound && G.compound(params.compound) !== c) return false;
          if (params.size) st.size = String(params.size).replace(/^(\d+)$/, '$1mg');
          if (params.sort) st.sort = { price: 'price', score: 'score', purity: 'purity', ship: 'ship' }[params.sort] || st.sort;
          if ('worldwide' in params) { st.ww = !!params.worldwide; el.querySelector('#oww').checked = st.ww; }
          if ('minScore' in params) { st.min = params.minScore ? String(params.minScore) : ''; el.querySelector('#omin').value = ['6.5', '6', '5'].indexOf(st.min) >= 0 ? st.min : ''; }
          if ('inStock' in params) { st.stock = !!params.inStock; el.querySelector('#ostock').checked = st.stock; }
          draw(); return true;
        }
      };
    }
  };

  /* =================== COAS =================== */
  P.coas = {
    title: 'COA library',
    render: function () {
      var labs = G.data.coas.map(function (c) { return c.lab; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort();
      var cps = G.compounds().map(function (c) { return [c.slug, c.name]; }).sort(function (a, b) { return a[1].localeCompare(b[1]); });
      var vs = G.vendors().map(function (v) { return [v.slug, v.name]; });
      var nV = G.data.coas.filter(function (c) { return c.status === 'Verified'; }).length;
      return '<section class="page-hero"><div class="wrap"><div class="page-hero__row"><div><span class="eyebrow" data-rv>' + nV + ' verified · ' + (G.data.coas.length - nV) + ' pending · ' + labs.length + ' labs</span><h1 class="d-l" style="margin-top:16px" data-rv><span data-count="' + G.data.coas.length + '">' + G.data.coas.length + '</span> certificates.<br>Searchable.</h1></div>' +
        '<p class="page-hero__side" data-rv>Every certificate of analysis on the platform, from the labs and vendors behind them. Each COA covers one lot.<small class="demo-line">Demo reports from the staging dataset; real COAs load from the vendor API.</small></p></div></div></section>' +
        '<section style="padding-bottom:clamp(72px,9vw,136px)"><div class="wrap">' +
        '<form class="filters filters--coa" id="cf" onsubmit="return false" aria-label="Filter lab reports">' +
        '<div class="fsheet" id="ksheet" aria-label="Lab report filters">' + A.sheetParts('Filter lab reports', 'ksheet-go').head +
        sel('compound', 'Compound', [['', 'All compounds']].concat(cps)) + sel('vendor', 'Vendor', [['', 'All vendors']].concat(vs)) +
        sel('purity', 'Purity', [['', 'All'], ['99.5', '99.5% and up'], ['99', '99% and up'], ['98.5', '98.5% and up'], ['98', '98% and up']]) +
        sel('lab', 'Lab name', [['', 'All labs']].concat(labs.map(function (l) { return [l, l]; }))) + sel('status', 'Status', [['', 'All'], ['Verified', 'Verified'], ['Pending', 'Pending']]) +
        A.sheetParts('Filter lab reports', 'ksheet-go').foot + '</div>' +
        '<label class="field field--q"><span>Search</span><span class="search-inp">' + I('search') + '<input class="inp" type="search" name="q" data-luca="search" placeholder="Compound, vendor or batch" autocomplete="off"></span></label></form>' +
        '<div class="resbar"><div class="resbar__l"><span class="rescount" id="kcount" aria-live="polite"></span></div><div class="resbar__r">' + A.sheetBtn('ksheet') + '<label class="sortsel"><span class="lbl">Sort by</span><select class="sel" id="ksort"><option value="purity">Highest purity</option><option value="purity-asc">Lowest purity</option><option value="compound">Compound A–Z</option></select></label></div></div>' +
        '<div id="kres"></div><div class="more" id="kmore"></div></div></section>';
      function sel(n, l, opts) { return '<label class="field"><span>' + l + '</span><select class="sel" name="' + n + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join('') + '</select></label>'; }
    },
    mount: function (el, p) {
      var st = { compound: p.compound || '', vendor: p.vendor || '', purity: p.purity || '', lab: p.lab || '', status: p.status || '', q: p.q || '', sort: p.sort || 'purity', shown: 12 };
      var form = el.querySelector('#cf'), res = el.querySelector('#kres'), more = el.querySelector('#kmore'), sheet = A.filterSheet(el);
      ['compound', 'vendor', 'purity', 'lab', 'status', 'q'].forEach(function (k) { if (form.elements[k]) form.elements[k].value = st[k]; });
      el.querySelector('#ksort').value = st.sort;
      function draw() {
        var list = G.coas({ compound: st.compound || null, vendor: st.vendor || null, status: st.status || null, lab: st.lab || null, minPurity: st.purity ? +st.purity : null, sort: st.sort === 'compound' ? null : st.sort });
        if (st.q) { var ql = st.q.toLowerCase(), qc = G.findCompound(st.q); list = list.filter(function (c) { return (qc && c.compound === qc.name) || c.compound.toLowerCase().indexOf(ql) >= 0 || c.vendor.toLowerCase().indexOf(ql) >= 0 || c.batch.toLowerCase().indexOf(ql) >= 0 || c.lab.toLowerCase().indexOf(ql) >= 0; }); }
        if (st.sort === 'compound') list = list.slice().sort(function (a, b) { return a.compound.localeCompare(b.compound) || b.purity - a.purity; });
        el.querySelector('#kcount').innerHTML = list.length + ' <span>lab reports</span>';
        res.innerHTML = list.length ? '<div class="grid g-3">' + list.slice(0, st.shown).map(A.coaCard).join('') + '</div>' : A.empty('No reports match', 'Try another lab or a lower purity floor. You can also ask a vendor to post a fresh COA.', '<button type="button" class="btn btn--dark btn--sm" data-kclear="1">Clear filters</button>');
        more.innerHTML = list.length > st.shown ? '<button type="button" class="btn btn--soft" data-kmore="1">Show more · ' + st.shown + ' of ' + list.length + '</button>' : '';
        sheet.count(['compound', 'vendor', 'purity', 'lab', 'status'].filter(function (k) { return st[k]; }).length, list.length, 'report');
        A.observe(res);
        var q = {}; ['compound', 'vendor', 'purity', 'lab', 'status', 'q'].forEach(function (k) { if (st[k]) q[k] = st[k]; }); if (st.sort !== 'purity') q.sort = st.sort; A.replaceParams('coas', q);
      }
      form.addEventListener('input', function (e) { if (e.target.name) { st[e.target.name] = e.target.value.trim(); st.shown = 12; draw(); } });
      el.querySelector('#ksort').addEventListener('change', function (e) { st.sort = e.target.value; draw(); });
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-kmore]')) { st.shown += 12; draw(); }
        if (e.target.closest('[data-kclear]')) { ['compound', 'vendor', 'purity', 'lab', 'status', 'q'].forEach(function (k) { st[k] = ''; if (form.elements[k]) form.elements[k].value = ''; }); draw(); }
      });
      draw();
      return { destroy: function () { sheet.destroy(); }, filter: function (params) { if (params.compound) { var c = G.compound(params.compound); st.compound = c ? c.slug : ''; form.elements.compound.value = st.compound; } if (params.vendor) { st.vendor = params.vendor; form.elements.vendor.value = st.vendor; } if (params.minPurity) { st.purity = String(params.minPurity); } draw(); return true; } };
    }
  };

  function notFound(h, p, href, lbl) { return '<section class="notfound"><div class="wrap">' + A.empty(h, p, '<a class="btn btn--dark btn--sm" href="' + href + '">' + lbl + '</a>') + '</div></section>'; }
  A.notFound = notFound;
})();

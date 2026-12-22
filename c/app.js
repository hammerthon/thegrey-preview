/* The Grey · Option C "Storefront": app core.
   Hash router, shared components (score, lab-report cell, offer rows, cards), Bid List + Cart drawers, instant search,
   the one-time research-use notice, and window.GreyPage (the adapter Luca and the switcher use). Pages register with
   GS.route(name, {title, render(params), mount(root, params), unmount(), events:[...]}) in pages-*.js. */
(function () {
  'use strict';
  var G = window.Grey;
  var GS = window.GS = window.GS || {};
  if (!G) { console.error('Option C: Grey core missing'); return; }
  var F = G.fmt, esc = F.esc;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  GS.$ = $; GS.$$ = $$; GS.esc = esc;
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  GS.reduced = RM;

  /* ---------------- icons ---------------- */
  var I = function (d, w) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.8) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  GS.icon = {
    check: I('<path d="m5 12.5 4.2 4L19 7"/>', 2.2),
    shield: I('<path d="M12 3 4.5 6v5.6c0 4.6 3.2 8.4 7.5 9.4 4.3-1 7.5-4.8 7.5-9.4V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>'),
    doc: I('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
    clock: I('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    truck: I('<path d="M3 6.5h11v9.5H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.7"/><circle cx="17" cy="18" r="1.7"/>'),
    globe: I('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5S9.6 5.9 12 3.5z"/>'),
    pin: I('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
    arrow: I('<path d="M5 12h14M13 6l6 6-6 6"/>', 2),
    plus: I('<path d="M12 5v14M5 12h14"/>', 2),
    x: I('<path d="M6 6l12 12M18 6 6 18"/>', 2),
    list: I('<path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1Z"/><path d="M16 5h2a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h2"/><path d="M9 11h6M9 15h4"/>'),
    listplus: I('<path d="M4 6h11M4 12h8M4 18h6"/><path d="M18 13v8M14 17h8"/>', 2),
    cart: I('<path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L21 8H6"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>'),
    search: I('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 2),
    info: I('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
    alert: I('<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.3"/>'),
    spark: I('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>'),
    up: I('<path d="M7 17 17 7M9 7h8v8"/>', 2),
    down: I('<path d="M7 7l10 10M17 9v8H9"/>', 2),
    flask: I('<path d="M9 3h6M10 3v6L4.8 18.2A1.9 1.9 0 0 0 6.5 21h11a1.9 1.9 0 0 0 1.7-2.8L14 9V3"/><path d="M7.5 15h9"/>'),
    gavel: I('<path d="m14 5 5 5M11.5 7.5l5 5M8 11l5 5M3 21l6-6M13 3l8 8-3 3-8-8z"/>'),
    box: I('<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'),
    lock: I('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    chat: I('<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 1 1 20 12z"/>'),
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z"/></svg>'
  };
  var IC = GS.icon;

  /* ---------------- small helpers ---------------- */
  GS.plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
  GS.money = function (n) { return F.usd(n); };
  GS.money0 = function (n) { return F.usd0(n); };
  GS.sizeLabel = function (s) { return String(s || '').replace(/(\d)\s*mg/i, '$1 mg'); };
  GS.moq = function (l) { return l.moq_n || 1; };
  GS.days = function (l) { var m = String(l.ship || '').match(/(\d+)\s*-\s*(\d+)/); return m ? [+m[1], +m[2]] : (G.vendor(l.vendor_slug) || {}).ship_days || [9, 9]; };
  GS.daysLabel = function (d) { return d[0] === d[1] ? d[0] + ' days' : d[0] + '–' + d[1] + ' days'; };
  GS.hue = function (v) { return v.hue == null ? 30 : v.hue; };
  GS.mono = function (v, cls) {
    var h = GS.hue(v);
    return '<span class="mono' + (cls ? ' ' + cls : '') + '" aria-hidden="true" style="background:hsl(' + h + ' 38% 92%);color:hsl(' + h + ' 42% 28%)">' + esc(v.initial || v.name.charAt(0)) + '</span>';
  };
  GS.band = function (s) { return F.scoreBand(s); };
  GS.score = function (s, withLabel) {
    var b = F.scoreBand(s);
    return '<span class="score" title="Grey Score ' + F.score(s) + ' of 10"><span class="sv b-' + b + '">' + F.score(s) + '</span>' + (withLabel === false ? '' : '<small>' + F.scoreLabel(s) + '</small>') + '</span>';
  };
  var BANDC = { excellent: '#1D6A47', strong: '#2F7F58', fair: '#8A6A2B', watch: '#B4661E', 'high-risk': '#A3291D' };
  GS.bandColor = function (s) { return BANDC[F.scoreBand(s)]; };
  GS.ring = function (s, size, stroke) {
    size = size || 56; stroke = stroke || 5;
    var r = (size - stroke) / 2, C = 2 * Math.PI * r, off = C * (1 - Math.max(0, Math.min(10, s)) / 10);
    return '<span class="ring" style="width:' + size + 'px;height:' + size + 'px" role="img" aria-label="Grey Score ' + F.score(s) + ' of 10, ' + F.scoreLabel(s) + '">' +
      '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '"><circle class="trk" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="' + stroke + '"/>' +
      '<circle class="val" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + GS.bandColor(s) + '" stroke-width="' + stroke + '" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + C.toFixed(1) + '" data-off="' + off.toFixed(1) + '"/></svg>' +
      '<b style="font-size:' + Math.round(size * 0.3) + 'px">' + F.score(s) + '</b></span>';
  };
  GS.stars = function (r) { var full = Math.round(r); return '<span class="stars" aria-hidden="true">' + '★★★★★'.slice(0, full) + '<span style="opacity:.25">' + '★★★★★'.slice(full) + '</span></span>'; };
  GS.pays = function (v) {
    return String(v.payments || '').split(/\s*·\s*/).filter(Boolean).map(function (p) {
      return p.replace(/^Bank Wire$/i, 'Bank wire').replace(/^USDT.*$/i, 'USDT').replace(/^Bitcoin.*$/i, 'BTC').replace(/^USDC.*$/i, 'USDC');
    });
  };
  GS.payChips = function (v) { return '<div class="pay" aria-label="Payment methods this vendor accepts">' + GS.pays(v).map(function (p) { return '<span class="chip">' + esc(p) + '</span>'; }).join('') + '</div>'; };
  GS.cat = function (c) { return GS.catColor((c && c.category) || c); };
  GS.compoundOf = function (l) { return G.compound(l.compound_slug) || G.compound(l.compound); };
  GS.ago = function (ts) { return F.ago(ts); };

  /* lab report for one listing: verified | pending | posted (month on listing, not in library yet) | none */
  GS.coaInfo = function (l) {
    var c = G.bestCoa(l);
    if (c) return { state: c.status === 'Verified' ? 'verified' : 'pending', purity: c.purity, lab: c.lab, batch: c.batch, month: l.coa, age: l.coa_age_months, coa: c };
    if (l.coa) return { state: 'posted', month: l.coa, age: l.coa_age_months };
    return { state: 'none' };
  };
  /* purity bar: the scale runs 95 to 100%, so a passing 97.6% report reads as a solid bar, not a failure */
  /* a brand-name medicine typed into a search box (ozempic, mounjaro, ...): never steer it toward a research compound */
  GS.brandName = function (t) { var k = String(t || '').toLowerCase().replace(/[^a-z]/g, ''); return !!(k && G.brands && Object.prototype.hasOwnProperty.call(G.brands, k)); };
  /* Grey Score rank as the directory orders it: ties share a place ("Joint #1 of 44") */
  GS.rankLabel = function (v) {
    var all = G.vendors(), above = all.filter(function (x) { return x.grey_score > v.grey_score; }).length, tie = all.filter(function (x) { return x.grey_score === v.grey_score; }).length;
    return (tie > 1 ? 'Joint #' : 'Rank #') + (above + 1) + ' of ' + all.length;
  };
  GS.purityBar = function (p) { var w = Math.max(6, Math.min(100, (p - 95) / 5 * 100)); return '<i style="--p:' + w.toFixed(0) + '%" aria-hidden="true"></i>'; };
  GS.fresh = function (age) { return age == null ? '' : age <= 2 ? ' · fresh' : age >= 9 ? ' · ageing' : ''; };
  GS.labCell = function (l) {
    var k = GS.coaInfo(l);
    if (k.state === 'verified' || k.state === 'pending') {
      return '<div class="labcell"><button type="button" class="' + (k.state === 'pending' ? 'pending' : '') + '" data-act="coa" data-listing="' + esc(l.id) + '">' + (k.state === 'pending' ? IC.clock : IC.shield) +
        '<span>' + F.pct(k.purity) + ' HPLC · ' + esc(k.lab) + '</span></button><small>' + (k.state === 'pending' ? 'Pending check' : 'Verified') + (k.month ? ' · ' + esc(k.month) : '') + GS.fresh(k.age) + ' · ' + esc(k.batch) + '</small></div>';
    }
    if (k.state === 'posted') {
      return '<div class="labcell"><button type="button" class="pending" data-act="coa" data-listing="' + esc(l.id) + '">' + IC.doc + '<span>Report on file · ' + esc(k.month) + '</span></button><small>Awaiting The Grey\u2019s check' + GS.fresh(k.age) + '</small></div>';
    }
    return '<div class="labcell"><button type="button" class="none" data-act="req-report" data-listing="' + esc(l.id) + '">' + IC.alert + '<span>No lab report yet</span></button><small>Ask the vendor to post one</small></div>';
  };
  /* "Best tested" is Grey.bestTested(compound): vendors ranked by their best verified COA for that compound. One order
     for the sort button, the "Best tested" badge, Luca's answer and his buy tour. Vendors with no verified report for it
     follow: a report awaiting The Grey's check (by purity), then a report on file (fresher first), then none. */
  var btCache = {};
  GS.testedRanks = function (compound) {
    var c = compound && typeof compound === 'object' ? compound : G.compound(compound);
    if (!c) return {};
    if (btCache[c.slug]) return btCache[c.slug];
    var out = {};
    (G.bestTested(c.slug, 999) || []).forEach(function (r, i) { if (r.vendor && !out[r.vendor.slug]) out[r.vendor.slug] = { i: i, purity: r.purity, coa: r.coa }; });
    return (btCache[c.slug] = out);
  };
  GS.testedRank = function (l) { return GS.testedRanks(l.compound_slug)[l.vendor_slug] || null; };
  GS.testRank = function (l) {   // for offers without a verified report for this compound
    var k = GS.coaInfo(l);
    if (k.state === 'verified') return 300 + k.purity;
    if (k.state === 'pending') return 200 + k.purity;
    if (k.state === 'posted') return 100 - (k.age == null ? 12 : k.age);
    return 0;
  };
  GS.testedCmp = function (a, b) {
    var ra = GS.testedRank(a), rb = GS.testedRank(b);
    if (ra && rb) return ra.i - rb.i || a.price_mg - b.price_mg;
    if (ra || rb) return ra ? -1 : 1;
    return GS.testRank(b) - GS.testRank(a) || a.price_mg - b.price_mg;
  };
  GS.sortOffers = function (list, mode) {
    var r = list.slice(), V = function (l) { return G.vendor(l.vendor_slug); };
    var stock = function (a, b) { return (b.in_stock ? 1 : 0) - (a.in_stock ? 1 : 0); };
    var cmp = {
      price: function (a, b) { return stock(a, b) || a.price_mg - b.price_mg; },
      tested: function (a, b) { return stock(a, b) || GS.testedCmp(a, b); },
      fastest: function (a, b) { return stock(a, b) || GS.days(a)[0] - GS.days(b)[0] || GS.days(a)[1] - GS.days(b)[1] || a.price_mg - b.price_mg; },
      score: function (a, b) { return stock(a, b) || V(b).grey_score - V(a).grey_score || a.price_mg - b.price_mg; }
    }[mode] || null;
    if (cmp) r.sort(cmp);
    return r;
  };
  /* Luca's picks for one compound + vial size. One source of truth with Luca's own answer:
     - Best value: Grey.bestValue(compound, {size, country}).pick (65% price vs the cheapest offer, 35% Grey Score,
       vendors under Grey.SCORE_FLOOR (5.0) skipped), which prefers an offer with a lab report on file (D5), exactly as
       Luca does. Kept to vendors that ship to the buyer's country when one is set. The counts come from bidList.match.
     - Best tested: the first in-stock offer in Grey.bestTested order (GS.testedCmp), the same row the "Best tested"
       sort puts on top.
     Each pick says which rule it is, so the badge and Luca's "best value / best tested" read the same. */
  GS.verifiedPurity = function (l) { var r = GS.testedRank(l); return r ? r.purity : 0; };
  GS.picks = function (c, size) {
    if (!c || !size) return null;
    var country = (G.prefs && G.prefs.get('country')) || '';
    var m = G.bidList.match([{ compound: c.name, size: size, qty: 1 }]);
    var ships = country ? G.shipsTo(country).map(function (v) { return v.slug; }) : null;
    var cand = ships ? m.vendors.filter(function (x) { return ships.indexOf(x.vendor.slug) >= 0; }) : m.vendors;
    var scoped = !!(ships && cand.length);
    if (!cand.length) cand = m.vendors;   // nobody ships there: fall back to every vendor, and don't claim the country
    if (!cand.length) return null;
    var floor = G.SCORE_FLOOR || 5, ok = cand.filter(function (x) { return !x.belowFloor; }), pool = ok.length ? ok : cand;
    // D5: the value pick is Grey.bestValue's `pick`, the same listing Luca names: the best value with a (demo) lab report
    // on file; `top` is kept when the absolute best value had to be passed over for having none
    var bv = typeof G.bestValue === 'function' ? G.bestValue(c.slug, { size: size, country: scoped ? country : '' }) : null;
    var vl = bv && bv.pick ? bv.pick : pool[0].lines[0].listing;
    var inS = G.listings({ compound: c.slug, size: size, inStock: true });   // the same pool Luca weighs for "best tested"
    if (scoped) inS = inS.filter(function (l) { return ships.indexOf(l.vendor_slug) >= 0; });
    if (!inS.length) inS = cand.map(function (x) { return x.lines[0].listing; });
    var lo = Math.min.apply(null, inS.map(function (l) { return l.price_mg; }));
    var tl = inS.slice().sort(GS.testedCmp)[0];
    var pick = function (l) { return { listing: l, vendor: G.vendor(l.vendor_slug), coa: GS.coaInfo(l) }; };
    var value = pick(vl), tested = pick(tl);
    value.over = Math.round((vl.price_mg / lo - 1) * 100);
    value.passed = bv && bv.top && bv.top.id !== vl.id ? pick(bv.top) : null;
    tested.purity = GS.verifiedPurity(tl);
    return { value: value, tested: tested, same: vl.id === tl.id, n: cand.length, ok: ok.length, skipped: cand.length - ok.length, floor: floor, floorOK: ok.length > 0, country: scoped ? country : '', lo: lo };
  };
  /* plain-English lab evidence for one listing: {big, small, txt} */
  GS.labLine = function (k) {
    if (k.state === 'verified') return { big: F.pct(k.purity), small: esc(k.lab), txt: 'a verified ' + F.pct(k.purity) + ' report from ' + k.lab };
    if (k.state === 'pending') return { big: F.pct(k.purity), small: 'pending check', txt: 'a ' + F.pct(k.purity) + ' report awaiting The Grey\u2019s check' };
    if (k.state === 'posted') return { big: 'On file', small: 'report · ' + esc(k.month), txt: 'a report on file from ' + k.month + ', not in the library yet' };
    return { big: 'None yet', small: 'lab report', txt: 'no lab report posted yet' };
  };

  /* qty stepper */
  GS.qty = function (val, min, label, attrs) {
    return '<div class="qty"><button type="button" data-act="qty-step" data-d="-1" aria-label="One less">\u2212</button><input type="number" inputmode="numeric" min="' + (min || 1) + '" max="9999" value="' + val + '" aria-label="' + esc(label || 'Quantity') + '" data-qty ' + (attrs || '') + '><button type="button" data-act="qty-step" data-d="1" aria-label="One more">+</button></div>';
  };

  /* offer row: mode 'compound' (first column = vendor) or 'vendor' (first column = compound) */
  GS.offerRow = function (l, opts) {
    opts = opts || {};
    var v = G.vendor(l.vendor_slug), c = GS.compoundOf(l), d = GS.days(l), moq = GS.moq(l);
    var first = opts.mode === 'vendor'
      ? '<div class="vend"><span class="mono" aria-hidden="true" style="background:' + GS.cat(c).soft + ';padding:0;overflow:hidden;width:34px;height:44px">' + GS.vial(c, l.size, { label: '' }).replace('role="img"', 'aria-hidden="true"') + '</span><div><a href="#/compound/' + esc(c.slug) + '" data-luca="compound:' + esc(c.slug) + '">' + esc(l.compound) + '</a><small>' + esc(GS.sizeLabel(l.size)) + ' vial · ' + esc(c.category) + '</small></div></div>'
      : '<div class="vend">' + GS.mono(v) + '<div><a href="#/vendor/' + esc(v.slug) + '" data-luca="vendor:' + esc(v.slug) + '">' + esc(v.name) + '</a><small>' + esc(v.region) + (v.ships_worldwide ? ' · ships worldwide' : '') + '</small></div><span style="margin-left:auto">' + GS.score(v.grey_score, false) + '</span></div>' +
        (opts.pick || opts.tested ? '<span class="flags">' + (opts.pick ? '<span class="pickflag">' + IC.spark.replace('<svg', '<svg style="width:12px;height:12px"') + ' Luca\u2019s pick · Best value</span>' : '') + (opts.tested ? '<span class="pickflag tested">' + IC.shield.replace('<svg', '<svg style="width:12px;height:12px"') + ' Best tested</span>' : '') + '</span>' : '');
    return '<tr data-row data-luca="listing:' + esc(l.id) + '" class="' + (opts.pick ? 'is-pick ' : '') + (l.in_stock ? '' : 'oos') + '">' +
      '<td class="c-vend">' + first + '</td>' +
      '<td class="c-pr pr"><b class="tnum">' + F.mg(l.price_mg) + '</b><small class="tnum">' + F.usd(l.price_vial) + ' per ' + esc(GS.sizeLabel(l.size)) + ' vial</small></td>' +
      '<td class="c-ship">' + (l.in_stock ? '<span class="tnum">' + GS.daysLabel(d) + '</span>' : '<span class="chip bad">Out of stock</span>') + '</td>' +
      '<td class="c-moq tnum">' + moq + (moq === 1 ? ' vial' : ' vials') + '</td>' +
      '<td class="c-lab">' + GS.labCell(l) + '</td>' +
      '<td class="c-act"><div class="rowacts">' + (l.in_stock
        ? GS.qty(Math.max(moq, opts.qty || 0), 1, 'Quantity, ' + l.compound + ' ' + l.size + ' from ' + v.name) + '<button type="button" class="btn pri sm" data-act="cart-add" data-id="' + esc(l.id) + '">Add to cart</button>'
        : '<button type="button" class="btn ghost sm" data-act="bid-add" data-c="' + esc(l.compound) + '" data-s="' + esc(l.size) + '" data-q="10">Add to Bid List</button>') +
      (l.in_stock ? '<button type="button" class="icon-act" data-act="bid-add" data-c="' + esc(l.compound) + '" data-s="' + esc(l.size) + '" aria-label="Add ' + esc(l.compound + ' ' + l.size) + ' to Bid List" title="Add to Bid List">' + IC.listplus + '</button>' : '') +
      '</div></td></tr>';
  };
  GS.offerTable = function (rows, opts) {
    opts = opts || {};
    return '<table class="otable"><thead><tr><th scope="col">' + (opts.mode === 'vendor' ? 'Compound' : 'Vendor') + '</th><th scope="col">Price</th><th scope="col">Ships in</th><th scope="col">MOQ</th><th scope="col">Lab report</th><th scope="col"><span class="sr">Actions</span></th></tr></thead><tbody>' + rows + '</tbody></table>';
  };

  /* compound summary for cards */
  GS.cstats = function (c) {
    var all = G.listings({ compound: c.slug }), inS = all.filter(function (l) { return l.in_stock; });
    var vset = {}; all.forEach(function (l) { vset[l.vendor_slug] = 1; });
    var coas = G.coas({ compound: c.slug }), ver = coas.filter(function (x) { return x.status === 'Verified'; });
    var min = inS.length ? Math.min.apply(null, inS.map(function (l) { return l.price_mg; })) : c.min_price_mg;
    return { all: all, inStock: inS, vendors: Object.keys(vset).length, coas: coas, verified: ver, best: coas.length ? Math.max.apply(null, coas.map(function (x) { return x.purity; })) : null, min: min };
  };
  GS.compoundCard = function (c, opts) {
    opts = opts || {};
    var s = GS.cstats(c), col = GS.cat(c);
    return '<article class="ccard rv" data-luca="compound:' + esc(c.slug) + '" style="--tint:' + col.soft + '">' +
      '<a class="art" href="#/compound/' + esc(c.slug) + '" tabindex="-1" aria-hidden="true">' + GS.vial(c, opts.size || '10mg') +
      (c.trend ? '<span class="flag chip ok">' + IC.up.replace('<svg', '<svg style="width:12px;height:12px"') + ' ' + c.trend + '% interest</span>' : '') + '</a>' +
      '<div class="body"><div class="cat" style="color:' + col.ink + '">' + esc(c.category) + '</div>' +
      '<h3><a href="#/compound/' + esc(c.slug) + '">' + esc(c.name) + '</a></h3>' +
      '<div class="meta">' + GS.plural(s.vendors, 'vendor') + ' · ' + c.sizes.map(GS.sizeLabel).join(', ') + '</div>' +
      (s.coas.length ? '<div class="coa-line">' + IC.shield + '<span>' + GS.plural(s.coas.length, 'lab report') + ' · best ' + F.pct(s.best) + '</span></div>' : '<div class="coa-line none">' + IC.doc + '<span>Lab reports on listings</span></div>') +
      '<div class="row"><div><span class="from">from</span><span class="price tnum">' + F.mg(s.min) + '</span></div><a class="btn ghost xs" href="#/compound/' + esc(c.slug) + '" aria-label="Compare ' + s.all.length + ' offers for ' + esc(c.name) + '">' + s.all.length + ' offers</a></div></div></article>';
  };
  GS.vendorCard = function (v) {
    var b = v.badge;
    return '<article class="vcard rv" data-luca="vendor:' + esc(v.slug) + '">' +
      '<div class="top">' + GS.mono(v) + '<div style="min-width:0"><h3><a href="#/vendor/' + esc(v.slug) + '">' + esc(v.name) + '</a></h3><div class="where">' + esc(v.region) + ' · on The Grey since ' + esc(v.member_since) + '</div></div>' + GS.ring(v.grey_score, 52, 5) + '</div>' +
      (b ? '<div class="badge"><b>' + esc(b.label) + '</b> · ' + esc(b.title) + '</div>' : '<div class="tiny" style="font-size:13px;color:var(--ink-2)">' + esc(v.tagline) + '</div>') +
      '<div class="chips"><span class="chip ' + (F.scoreBand(v.grey_score) === 'high-risk' || F.scoreBand(v.grey_score) === 'watch' ? 'warn' : 'line') + '">' + F.scoreLabel(v.grey_score) + '</span>' + (v.ships_worldwide ? '<span class="chip ok">' + IC.globe + ' Ships worldwide</span>' : '<span class="chip">' + IC.pin + ' Ships within ' + esc(v.region) + '</span>') + '</div>' +
      '<div class="facts"><div><b>' + v.listing_count + '</b>listings</div><div><b>' + v.coa_verified + '/' + v.coa_count + '</b>COAs verified</div><div><b>' + v.ship_days[0] + '–' + v.ship_days[1] + ' d</b>delivery</div></div>' +
      GS.payChips(v) + '</article>';
  };

  /* SH-05: a "#/route?ask=..." deep link. The router tidies unknown hash params away before luca.js (loaded last) reads
     them, so move ask into the query string first; luca.js reads both and drops it once asked. */
  function hoistAsk() {
    try {
      var h = location.hash, qi = h.indexOf('?'); if (qi < 0) return;
      var parts = h.slice(qi + 1).split('&'), ask = null;
      parts = parts.filter(function (kv) { if (/^ask=/.test(kv)) { ask = kv.slice(4); return false; } return !!kv; });
      if (ask == null) return;
      var search = location.search.replace(/([?&])ask=[^&]*(&|$)/, function (m, a, b) { return b ? a : ''; }).replace(/[?&]$/, '');
      history.replaceState(history.state, '', location.pathname + (search ? search + '&' : '?') + 'ask=' + ask + h.slice(0, qi) + (parts.length ? '?' + parts.join('&') : ''));
    } catch (e) { /* sandboxed history */ }
  }

  /* ---------------- Luca's portrait ----------------
     [data-luca-face] slots show the active Luca's own face, drawn with his shell's art (Luca 1: LucaOneArt, Luca 2:
     Luca2Rig), so the page never shows a stand-in avatar. Until his art has loaded (or with no Luca at all) the slot
     keeps a quiet monogram. */
  var faceN = 0, faceTry = 0, faceT = null;
  GS.lucaChoice = function () {
    if (window.LucaLoader && LucaLoader.choice) return String(LucaLoader.choice);
    var m = /[?&]luca=([12])\b/.exec(location.search); if (m) return m[1];
    try { var v = JSON.parse(localStorage.getItem('grey.v1.luca')); if (String(v) === '1' || String(v) === '2') return String(v); } catch (e) { /* private mode */ }
    return '1';
  };
  GS.faceSlot = function (cls) { return '<span class="lface ' + (cls || '') + '" data-luca-face aria-hidden="true"><b>L</b></span>'; };
  function paintFace(el) {
    var n = GS.lucaChoice(), W = window, p = 'cf' + (++faceN);
    try {
      if (n === '1' && W.LucaOneArt) {
        el.innerHTML = W.LucaOneArt.svg(p + '-', { viewBox: '34 20 132 132' });
        var P = W.LucaOneArt.basePose(); P.face.mouth = 'smile';
        W.LucaOneArt.rig(el.querySelector('svg')).render(P);
      } else if (n === '2' && W.Luca2Rig) {
        var host = document.createElement('span'); host.className = 'lf-host'; el.innerHTML = ''; el.appendChild(host);
        var rig = W.Luca2Rig.create(host, { prefix: p, reduced: true });
        rig.mood('happy', 1e9); for (var i = 0; i < 50; i++) rig.tick(1 / 60);
        var svg = host.querySelector('svg'); if (svg) { svg.setAttribute('viewBox', '50 8 140 140'); svg.removeAttribute('width'); svg.removeAttribute('height'); }
      } else return false;
      el.classList.add('has-face'); el.setAttribute('data-face', n);
      return true;
    } catch (e) { return false; }
  }
  GS.paintFaces = function (root) {
    var els = $$('[data-luca-face]:not(.has-face)', root || document);
    if (!els.length) return;
    var left = els.filter(function (el) { return !paintFace(el); });
    if (left.length && !faceT && faceTry < 40) faceT = setTimeout(function () { faceT = null; faceTry++; GS.paintFaces(); }, 250);
  };

  /* ---------------- router ---------------- */
  var routes = {};
  GS.route = function (name, def) { routes[name] = def; };
  var ID_KEYS = { vendor: 'slug', compound: 'slug', bid: 'id', track: 'order', about: 'section' };
  function parse(hash) {
    var h = String(hash || '').replace(/^#\/?/, '');
    var qi = h.indexOf('?'), path = qi >= 0 ? h.slice(0, qi) : h, qs = qi >= 0 ? h.slice(qi + 1) : '';
    var parts = path.split('/').filter(Boolean).map(function (p) { try { return decodeURIComponent(p); } catch (e) { return p; } });
    var route = parts[0] || 'home', params = {};
    if (ID_KEYS[route] && parts[1]) params[ID_KEYS[route]] = parts[1];
    if (qs) new URLSearchParams(qs).forEach(function (v, k) { params[k] = v; });
    return { route: route, params: params };
  }
  function href(route, params) {
    params = Object.assign({}, params || {});
    if (!route || route === 'home') return '#/';
    var key = ID_KEYS[route], h = '#/' + route;
    if (route === 'compound' && !params.slug && params.compound) { var c = G.compound(params.compound); if (c) params.slug = c.slug; delete params.compound; }
    if (route === 'vendor' && !params.slug && params.vendor) { var v = G.vendor(params.vendor); if (v) params.slug = v.slug; delete params.vendor; }
    if (key && params[key]) { h += '/' + encodeURIComponent(params[key]); delete params[key]; }
    var q = Object.keys(params).filter(function (k) { return params[k] != null && params[k] !== '' && params[k] !== false; })
      .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
    return h + (q ? '?' + q : '');
  }
  GS.href = href;
  var cur = { route: 'home', params: {}, def: null }, main;
  function render(opts) {
    opts = opts || {};
    var p = parse(location.hash), def = routes[p.route] || routes.notfound;
    if (!routes[p.route]) p = { route: 'notfound', params: { path: location.hash } };
    var sameRoute = cur.route === p.route && opts.keepScroll;
    // a real navigation (hashchange, GreyPage.go, back) closes whatever was open over the old page: a dialog, a drawer,
    // a spotlight. Same-route refreshes (filters, sorts, bids landing) keep them.
    if (!opts.keepScroll && !opts.initial) closeLayers();
    var y = window.scrollY, refocus = sameRoute ? focusSel(document.activeElement) : null;
    if (cur.def && cur.def.unmount) { try { cur.def.unmount(); } catch (e) { console.error(e); } }
    cur = { route: p.route, params: p.params, def: def };
    var gp = window.GreyPage; gp.route = p.route === 'notfound' ? 'home' : p.route; gp.params = p.params;
    closeMenu();
    var html;
    try { html = def.render(p.params); } catch (e) { console.error(e); html = '<div class="wrap page-h"><h1>Something went wrong</h1><p class="lead">This page hit an error in the concept build.</p></div>'; }
    main.innerHTML = '<div class="page' + (sameRoute ? '" style="animation:none' : '') + '">' + html + '</div>';
    if (def.mount) { try { def.mount(main.firstChild, p.params); } catch (e) { console.error(e); } }
    enhance(main);
    $$('[data-route]').forEach(function (a) { var on = a.getAttribute('data-route') === p.route || (p.route === 'compound' && a.getAttribute('data-route') === 'compounds') || (p.route === 'vendor' && a.getAttribute('data-route') === 'vendors') || (p.route === 'bid' && a.getAttribute('data-route') === 'bidding'); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    var t = typeof def.title === 'function' ? def.title(p.params) : def.title;
    document.title = (t ? t + ' · ' : '') + 'The Grey Storefront (concept)';
    if (sameRoute) {
      window.scrollTo(0, y);
      if (refocus) { var rf = main.querySelector(refocus); if (rf) { try { rf.focus({ preventScroll: true }); } catch (e) { rf.focus(); } } }
    }
    else if (!opts.initial) { window.scrollTo(0, 0); try { main.focus({ preventScroll: true }); } catch (e) { /* old browsers */ } }
    if (opts.keepScroll) relight();
    G.emit('page:change', { route: gp.route, params: p.params });
    var nAvoid = main.querySelectorAll('[data-luca-avoid]').length;
    if (nAvoid || lastAvoid) GS.layout();
    lastAvoid = nAvoid;
  }
  var lastAvoid = 0;
  /* a selector that finds "the same control" again after a re-render (sort/filter buttons, size pickers, form fields) */
  var FOCUS_KEYS = ['data-sort', 'data-size', 'data-bsort', 'data-f', 'data-f-clear', 'data-show', 'data-ms', 'data-ks', 'data-cat', 'data-rsort', 'data-bid-accept', 'data-bid-decline', 'data-ck', 'data-ap', 'data-apb', 'data-bl-c', 'data-ct-id', 'data-hc'];
  function focusSel(a) {
    if (!a || !main || !main.contains(a) || a === main) return null;
    var q = function (k) { return '[' + k + '="' + (window.CSS && CSS.escape ? CSS.escape(a.getAttribute(k)) : a.getAttribute(k)) + '"]'; };
    if (a.id && /^[A-Za-z][\w-]*$/.test(a.id)) return '#' + a.id;
    for (var i = 0; i < FOCUS_KEYS.length; i++) if (a.hasAttribute(FOCUS_KEYS[i])) return q(FOCUS_KEYS[i]) + (a.hasAttribute('value') && a.type === 'checkbox' ? '[value="' + a.value + '"]' : '');
    if (a.hasAttribute('data-apm')) return q('data-apm') + q('value');
    if (a.hasAttribute('data-act')) { var s2 = q('data-act'); ['data-id', 'data-c', 'data-s', 'data-listing', 'data-coa', 'data-max'].forEach(function (k) { if (a.hasAttribute(k)) s2 += q(k); }); return s2; }
    return null;
  }
  GS.refresh = function () { render({ keepScroll: true }); };
  GS.current = function () { return cur; };
  GS.go = function (route, params) {
    var h = href(route, params);
    if (location.hash === h) GS.refresh(); else location.hash = h;
  };

  /* after each render: reveal on scroll, rings, bars, counters */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (ents) {
    ents.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -6% 0px' }) : null;
  function enhance(root) {
    GS.paintFaces(root);
    $$('.rv', root).forEach(function (el, i) { if (!io || RM) el.classList.add('in'); else { el.style.transitionDelay = Math.min(i % 8, 7) * 40 + 'ms'; io.observe(el); } });
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        $$('circle.val[data-off]', root).forEach(function (c) { c.style.strokeDashoffset = c.getAttribute('data-off'); });
        $$('[data-w]', root).forEach(function (b) { b.style.transform = 'scaleX(' + b.getAttribute('data-w') + ')'; });
      });
    });
    $$('[data-count-to]', root).forEach(function (el) {
      var to = parseFloat(el.getAttribute('data-count-to')), dp = +(el.getAttribute('data-dp') || 0), pre = el.getAttribute('data-pre') || '', suf = el.getAttribute('data-suf') || '';
      if (RM) { el.textContent = pre + to.toFixed(dp) + suf; return; }
      var t0 = performance.now(), dur = 1100;
      (function step(t) { var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = pre + (to * e).toFixed(dp) + suf; if (k < 1) requestAnimationFrame(step); })(t0);
    });
  }
  GS.enhance = enhance;

  /* ---------------- counts, live pill ---------------- */
  function bump(el, n) {
    if (el.getAttribute('data-n') !== String(n)) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    el.textContent = n > 99 ? '99+' : n; el.setAttribute('data-n', n);
  }
  function paintCounts() {
    $$('[data-count=bidlist]').forEach(function (el) { bump(el, G.bidList.count()); });
    $$('[data-count=cart]').forEach(function (el) { bump(el, G.cart.count()); });
    var bl = $('.hdr [data-luca=bidlist]'), ct = $('.hdr [data-luca=cart]');
    if (bl) bl.setAttribute('aria-label', 'Bid List, ' + GS.plural(G.bidList.count(), 'item'));
    if (ct) ct.setAttribute('aria-label', 'Cart, ' + GS.plural(G.cart.count(), 'vial'));
  }
  /* the live pill: the newest open request, its 24-hour countdown ticking once a second, and how many vendors answered */
  var liveT = 0;
  function paintLive() {
    var pill = $('#livepill'); if (!pill) return;
    var open = G.bids.all().filter(function (r) { return r.status === 'open'; })[0];
    document.documentElement.classList.toggle('has-live', !!open);
    if (!open) { pill.classList.remove('on'); if (liveT) { clearInterval(liveT); liveT = 0; } return; }
    var n = G.bids.responded(open), N = open.matched.length, left = G.bids.timeLeft(open);
    pill.classList.add('on'); pill.href = href('bid', { id: open.id });
    var sp = pill.querySelector('span'), html = 'Live bid <b class="tnum">' + F.clock(left) + '</b> <em>' + n + '/' + N + '</em>';
    if (sp.innerHTML !== html) sp.innerHTML = html;
    pill.setAttribute('aria-label', 'Live bid request ' + open.id + ': ' + n + ' of ' + N + ' vendors answered, ' + F.left(left) + ' left to answer');
    if (!liveT) liveT = setInterval(paintLive, 1000);
  }
  /* C1: tell the Luca shells that an avoid zone ([data-luca-avoid]) opened or closed. Coalesced to one event per frame. */
  var layoutQ = 0;
  GS.layout = function () {
    if (layoutQ) return;
    layoutQ = requestAnimationFrame(function () { layoutQ = 0; try { window.dispatchEvent(new CustomEvent('grey:layout')); } catch (e) { /* old browsers */ } });
  };
  GS.announce = function (msg) { var l = $('#live'); if (l) { l.textContent = ''; setTimeout(function () { l.textContent = msg; }, 30); } };

  /* ---------------- Bid List panel (drawer + bidding page) ---------------- */
  GS.bidListPanel = function () {
    var items = G.bidList.items();
    var cs = G.compounds();
    var opts = cs.map(function (c) { return '<option value="' + esc(c.name) + '">' + esc(c.name) + '</option>'; }).join('');
    var add = '<form class="addrow" data-form="bl-add" aria-label="Add a compound to your Bid List"><select class="sel" name="c" aria-label="Compound"><option value="">Add a compound…</option>' + opts + '</select>' +
      '<select class="sel s" name="s" aria-label="Vial size"><option value="10mg">10 mg</option><option value="5mg">5 mg</option></select>' +
      '<button class="btn pri sm" type="submit">Add</button></form>';
    if (!items.length) {
      return '<div class="empty"><div class="ill">' + IC.list + '</div><b>Your Bid List is empty</b><p class="small" style="max-width:30em">Put several compounds on one list and send it once. Every vendor who stocks all of it gets 24 hours to send its own offer, at or under its listed prices. You never name a price.</p>' +
        '<div class="qadd" aria-label="Quick add">' + ['Retatrutide', 'Tirzepatide', 'BPC-157', 'GHK-Cu', 'Semaglutide'].map(function (n) { return '<button type="button" data-act="bl-quick" data-c="' + esc(n) + '">+ ' + esc(n) + ' 10 mg</button>'; }).join('') + '</div></div>' + add;
    }
    var lines = items.map(function (it) {
      var c = G.compound(it.compound) || { name: it.compound, slug: '', sizes: ['5mg', '10mg'], category: '' };
      return '<div class="lineitem slide-in"><div class="th">' + GS.vial(c, it.size, { label: '' }).replace('role="img"', 'aria-hidden="true"') + '</div>' +
        '<div style="min-width:0"><h4><a href="#/compound/' + esc(c.slug) + '">' + esc(it.compound) + '</a></h4>' +
        '<div class="minis" role="group" aria-label="Vial size">' + c.sizes.map(function (s) { return '<button type="button" aria-pressed="' + (s.toLowerCase() === it.size.toLowerCase()) + '" data-act="bl-size" data-c="' + esc(it.compound) + '" data-s="' + esc(it.size) + '" data-to="' + esc(s) + '">' + esc(GS.sizeLabel(s)) + '</button>'; }).join('') + '</div></div>' +
        '<div class="end">' + GS.qty(it.qty, 1, 'Vials of ' + it.compound + ' ' + it.size, 'data-bl-c="' + esc(it.compound) + '" data-bl-s="' + esc(it.size) + '"') +
        '<button type="button" class="rm" data-act="bl-rm" data-luca-noclick data-c="' + esc(it.compound) + '" data-s="' + esc(it.size) + '">Remove</button></div></div>';
    }).join('');
    return '<div class="lines">' + lines + '</div>' + add + GS.matchBox(items, 'list');
  };
  /* who can fill these items? used by the Bid List (drawer and bidding page) */
  GS.blockingHtml = function (blocking, many) {
    var list = (blocking || []).slice().sort(function (a, b) { return a.carriedBy - b.carriedBy; });
    if (!list.length) return 'Try the other vial size.';
    var lo = list[0].carriedBy, worst = list.filter(function (x) { return x.carriedBy === lo; }).slice(0, 3);
    return worst.map(function (x) { return '<b>' + esc(x.item.compound + ' ' + GS.sizeLabel(x.item.size)) + '</b> is in stock at ' + (x.carriedBy ? GS.plural(x.carriedBy, 'vendor') : 'no vendor right now'); }).join('; ') +
      '. Nobody stocks every line together, so there\u2019s no one to send it to. Try the other vial size' + (many ? ', or split it into a second list' : '') + '.';
  };
  GS.matchBox = function (items, source) {
    var m = G.bidList.match(items), n = m.vendors.length, vials = items.reduce(function (s, i) { return s + i.qty; }, 0);
    var act = source === 'cart' ? 'ct-bid' : 'bl-send';
    if (!n) {
      return '<div class="match no" role="status"><b>No single vendor stocks all ' + GS.plural(items.length, 'item') + ' yet</b><p>' + GS.blockingHtml(m.blocking, items.length > 1) + '</p></div>';
    }
    var floor = F.score(m.floor || G.SCORE_FLOOR || 5), ok = m.vendors.filter(function (x) { return !x.belowFloor; }), nOk = ok.length, skipped = n - nOk;
    if (!nOk) {
      return '<div class="match no" role="status"><b>Only vendors under Grey Score ' + floor + ' stock every item</b><p>' + (n === 1 ? '1 vendor can fill this list, and it scores' : GS.plural(n, 'vendor') + ' can fill this list, all scored') + ' under The Grey\u2019s ' + floor + ' floor. Try the other vial size or split the list to reach better-scored vendors.</p>' +
        '<div class="formacts"><button type="button" class="btn ghost sm" data-act="' + act + '" data-max="0">' + (n === 1 ? 'Send to this vendor anyway' : 'Send to them anyway') + '</button></div></div>';
    }
    var cheap = ok.slice().sort(function (a, b) { return a.total - b.total; })[0];
    var avs = '<div class="vavs">' + ok.slice(0, 5).map(function (x) { var h = GS.hue(x.vendor); return '<span><i style="background:hsl(' + h + ' 38% 90%);color:hsl(' + h + ' 42% 28%)">' + esc(x.vendor.initial) + '</i>' + esc(x.vendor.name) + '</span>'; }).join('') + (nOk > 5 ? '<span style="padding-left:9px">+' + (nOk - 5) + ' more</span>' : '') + '</div>';
    return '<div class="match" role="status"><b>' + GS.plural(nOk, 'vendor', 'vendors') + ' at Grey Score ' + floor + '+ ' + (nOk === 1 ? 'stocks' : 'stock') + ' every item</b>' +
      '<p>' + GS.plural(vials, 'vial') + ' in total. Lowest listed total among them: <b class="tnum">' + F.usd(cheap.total) + '</b> at ' + esc(cheap.vendor.name) + '. Each one gets 24 hours to send its own offer, at or under its listed prices. You never name a price.</p>' + avs +
      '<p class="tiny mfine">' + (skipped ? 'Skipped ' + GS.plural(skipped, 'vendor') + ' under Grey Score ' + floor + '.' : 'Every matched vendor scores ' + floor + ' or more.') + '</p>' +
      '<div class="formacts"><button type="button" class="btn brass sm" data-act="' + act + '" data-max="0">' + (nOk === 1 ? 'Send it to this vendor' : 'Send it to all ' + nOk + ' vendors') + '</button></div></div>';
  };
  /* the cart's "send it out to bid" box (cart drawer, cart page): Grey.bids.fromCart, the same as the checkout choice */
  GS.cartBidBox = function () {
    var items = GS.cartItemsAsBid(), m = G.bidList.match(items), ok = m.vendors.filter(function (x) { return !x.belowFloor; });
    var pool = ok.length ? ok : m.vendors;
    if (!pool.length) return '<div class="match no" role="status"><b>Can\u2019t send this cart to bid yet</b><p>' + GS.blockingHtml(m.blocking, false) + ' Checking out at listed prices still works.</p></div>';
    var avs = '<div class="vavs">' + pool.slice(0, 4).map(function (x) { var h = GS.hue(x.vendor); return '<span><i style="background:hsl(' + h + ' 38% 90%);color:hsl(' + h + ' 42% 28%)">' + esc(x.vendor.initial) + '</i>' + esc(x.vendor.name) + '</span>'; }).join('') + (pool.length > 4 ? '<span style="padding-left:9px">+' + (pool.length - 4) + ' more</span>' : '') + '</div>';
    return avs + '<div class="formacts"><button type="button" class="btn brass sm" data-act="ct-bid" data-luca="cart.bid">' + IC.gavel + ' Send to bid · ' + GS.plural(pool.length, 'vendor') + '</button></div>' +
      '<p class="tiny">Your cart moves into the bid request. Accept any offer the moment it lands; if nobody wins in 24 hours, buy at full price or send it again.</p>';
  };
  GS.bidFromCart = function (where) {
    var r = G.bids.fromCart();
    if (!r.ok) { G.toast(r.blocking && r.blocking.length ? 'No single vendor stocks everything in your cart, so it can\u2019t go out to bid. Checking out at listed prices still works.' : r.error, 'warn'); return r; }
    GS.closeDrawer();
    var n = r.request.matched.length;
    G.toast('Sent to ' + (n === 1 ? 'the 1 vendor' : 'all ' + n + ' vendors') + ' who stock all of it. They have 24 hours to beat your cart\u2019s prices.', 'ok');
    GS.go('bid', { id: r.request.id });
    return r;
  };
  GS.cartItemsAsBid = function () {
    var agg = {};
    G.cart.items().forEach(function (it) { var k = it.listing.compound + '|' + it.listing.size; (agg[k] = agg[k] || { compound: it.listing.compound, size: it.listing.size, qty: 0 }).qty += it.qty; });
    return Object.keys(agg).map(function (k) { return agg[k]; });
  };

  /* ---------------- Cart panel ---------------- */
  GS.cartLine = function (it) {
    var l = it.listing, c = GS.compoundOf(l), k = GS.coaInfo(l), moq = GS.moq(l);
    var coa = k.state === 'verified' ? '<div class="coa-line">' + IC.shield + '<span>' + F.pct(k.purity) + ' · ' + esc(k.lab) + '</span></div>'
      : k.state === 'pending' ? '<div class="coa-line pending">' + IC.clock + '<span>' + F.pct(k.purity) + ' · pending check</span></div>'
      : k.state === 'posted' ? '<div class="coa-line pending">' + IC.doc + '<span>Report on file · ' + esc(k.month) + '</span></div>'
      : '<div class="coa-line none">' + IC.alert + '<span>No lab report yet</span></div>';
    return '<div class="lineitem" data-row data-luca="listing:' + esc(l.id) + '"><div class="th">' + GS.vial(c, l.size, { label: '' }).replace('role="img"', 'aria-hidden="true"') + '</div>' +
      '<div style="min-width:0"><h4><a href="#/compound/' + esc(c.slug) + '">' + esc(l.compound) + ' · ' + esc(GS.sizeLabel(l.size)) + '</a></h4>' + coa +
      '<div class="sub tnum">' + F.usd(l.price_vial) + ' per vial' + (moq > 1 ? ' · min ' + moq : '') + (l.in_stock ? ' · ships in ' + GS.daysLabel(GS.days(l)) : '') + '</div></div>' +
      '<div class="end">' + GS.qty(it.qty, moq, 'Vials of ' + l.compound + ' ' + l.size, 'data-ct-id="' + esc(l.id) + '"') + '<b class="tnum">' + F.usd(it.subtotal) + '</b><button type="button" class="rm" data-act="ct-rm" data-luca-noclick data-id="' + esc(l.id) + '">Remove</button></div></div>';
  };
  GS.cartGroups = function () {
    return G.cart.byVendor().map(function (g) {
      var v = g.vendor;
      return '<section class="vgroup" data-luca="vendor:' + esc(v.slug) + '" aria-label="Items from ' + esc(v.name) + '"><div class="vg-h">' + GS.mono(v) + '<div><h3><a href="#/vendor/' + esc(v.slug) + '">' + esc(v.name) + '</a></h3><div class="sub">' + esc(v.region) + ' · delivery in about ' + v.ship_days[0] + '–' + v.ship_days[1] + ' days</div></div>' + GS.score(v.grey_score) + '</div>' +
        g.items.map(GS.cartLine).join('') +
        '<div class="vg-f"><span class="muted">Pay ' + esc(v.name) + ' directly: ' + GS.pays(v).join(' · ') + '</span><b>' + F.usd(g.subtotal) + '</b></div></section>';
    }).join('');
  };
  function cartDrawer() {
    var groups = G.cart.byVendor(), n = G.cart.count();
    var head = '<div class="d-h"><h2 id="dct-h">Cart</h2><span class="n">' + (n ? GS.plural(n, 'vial') + ' · ' + GS.plural(groups.length, 'vendor') : '') + '</span><button type="button" class="x" data-act="drawer-close" aria-label="Close cart">' + IC.x + '</button></div>';
    if (!n) return head + '<div class="d-b"><div class="empty"><div class="ill">' + IC.cart + '</div><b>Your cart is empty</b><p class="small">Every listing shows its lab report before you add it. One cart can hold offers from several vendors.</p><a class="btn pri" href="#/compounds" data-act="drawer-close-nav">Shop by compound</a></div></div>';
    return head + '<div class="d-b">' + GS.cartGroups() +
      '<div class="tobid"><h3>Or send it out to bid</h3><p>Every vendor who stocks all of it gets 24 hours to beat these prices. You never name a price.</p>' + GS.cartBidBox() + '</div></div>' +
      '<div class="d-f"><div class="r t"><span>Total</span><span class="tnum">' + F.usd(G.cart.total()) + '</span></div>' +
      '<div class="row2"><a class="btn ghost" href="#/cart" data-act="drawer-close-nav">View cart</a><a class="btn pri" href="#/checkout" data-act="drawer-close-nav" data-luca="checkout">Checkout</a></div>' +
      '<p class="tiny">Checkout asks once more: buy at listed prices, or send it out to bid. No payment is taken here.</p></div>';
  }
  function bidDrawer() {
    var n = G.bidList.count();
    return '<div class="d-h"><h2 id="dbl-h">Bid List</h2><span class="n">' + (n ? GS.plural(n, 'item') + ' · ' + GS.plural(G.bidList.vials(), 'vial') : '') + '</span><button type="button" class="x" data-act="drawer-close" aria-label="Close Bid List">' + IC.x + '</button></div>' +
      '<div class="d-b" data-luca="bidlist">' + GS.bidListPanel() + '</div>' +
      '<div class="d-f"><a class="btn ghost" href="#/bidding" data-act="drawer-close-nav">How bidding works</a><p class="tiny">Vendors answer within 24 hours with their own offer. Up to 20 items per list.</p></div>';
  }

  /* ---------------- drawers ---------------- */
  var openDrawer = null, lastFocus = null;
  function paintDrawer() {
    if (!openDrawer) return;
    var el = $('#drawer-' + openDrawer), b = el.querySelector('.d-b'), st = b ? b.scrollTop : 0;
    var focusSel = document.activeElement && el.contains(document.activeElement) ? focusKey(document.activeElement) : null;
    el.innerHTML = openDrawer === 'cart' ? cartDrawer() : bidDrawer();
    var nb = el.querySelector('.d-b'); if (nb) nb.scrollTop = st;
    if (focusSel) { var f = el.querySelector(focusSel); if (f) f.focus(); }
  }
  function focusKey(a) {
    if (a.hasAttribute('data-bl-c')) return '[data-bl-c="' + CSS.escape(a.getAttribute('data-bl-c')) + '"][data-bl-s="' + CSS.escape(a.getAttribute('data-bl-s')) + '"]';
    if (a.hasAttribute('data-ct-id')) return '[data-ct-id="' + CSS.escape(a.getAttribute('data-ct-id')) + '"]';
    var act = a.getAttribute('data-act'); if (act) return '[data-act="' + act + '"]';
    return null;
  }
  GS.openDrawer = function (which) {
    if (openDrawer && openDrawer !== which) GS.closeDrawer(true);
    lastFocus = lastFocus || document.activeElement;
    openDrawer = which; paintDrawer();
    var el = $('#drawer-' + which);
    el.classList.add('on'); el.setAttribute('aria-hidden', 'false'); el.setAttribute('data-luca-avoid', ''); $('#scrim').classList.add('on');
    setTimeout(function () { var x = el.querySelector('.x'); if (x) x.focus(); }, 60);
    GS.layout(); setTimeout(GS.layout, 460);   // again once the slide-in has finished
  };
  GS.closeDrawer = function (swap) {
    if (!openDrawer) return;
    var el = $('#drawer-' + openDrawer);
    el.classList.remove('on'); el.setAttribute('aria-hidden', 'true'); el.removeAttribute('data-luca-avoid');
    openDrawer = null; GS.layout();
    if (!swap) { $('#scrim').classList.remove('on'); if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus(); lastFocus = null; }
  };
  GS.drawerOpen = function () { return openDrawer; };

  /* ---------------- modal (COA sheet, search on phones) ---------------- */
  var modalFocus = null;
  GS.modal = function (html, label) {
    modalFocus = document.activeElement;
    var host = $('#modal-host');
    host.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(label || 'Dialog') + '" data-act="modal-bg"><div class="box" data-luca-avoid>' + html + '<button type="button" class="x" data-act="modal-close" aria-label="Close">' + IC.x + '</button></div></div>';
    setTimeout(function () { var f = host.querySelector('[autofocus]') || host.querySelector('.x'); if (f) f.focus(); }, 40);
    GS.layout();
    return host.firstChild;
  };
  GS.closeModal = function () { var host = $('#modal-host'); if (!host.firstChild) return; host.innerHTML = ''; if (modalFocus && document.contains(modalFocus)) modalFocus.focus(); modalFocus = null; GS.layout(); };
  GS.modalOpen = function () { var host = $('#modal-host'); return !!(host && host.firstChild); };
  /* everything layered over the page: the dialog, a drawer, the phone menu, a spotlight (focus goes to the new page) */
  function closeLayers() {
    if (GS.modalOpen()) { modalFocus = null; GS.closeModal(); }
    if (openDrawer) { lastFocus = null; GS.closeDrawer(); }
    closeMenu();
    if (GS.unspot) GS.unspot();
  }
  GS.closeLayers = closeLayers;

  /* illustrative COA render */
  function seeded(s) { var x = 0; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return function () { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
  GS.chromatogram = function (purity, seed, about) {
    var r = seeded(String(seed || 'x')), W = 520, H = 150, base = 132;
    var peaks = [{ x: 268, h: 112, w: 5.5 }];
    var imp = Math.max(0.05, 100 - purity), n = 3 + Math.floor(r() * 3);
    for (var i = 0; i < n; i++) peaks.push({ x: 60 + r() * 400, h: 3 + imp * (6 + r() * 10), w: 3 + r() * 4 });
    var d = '';
    for (var x = 0; x <= W; x += 2) {
      var y = base - Math.sin(x / 17) * 0.6 - r() * 0.8;
      peaks.forEach(function (p) { y -= p.h * Math.exp(-Math.pow(x - p.x, 2) / (2 * p.w * p.w)); });
      d += (x ? 'L' : 'M') + x + ' ' + y.toFixed(1);
    }
    var ticks = ''; for (var t = 0; t <= 10; t++) { var tx = t * 52; ticks += '<line x1="' + tx + '" x2="' + tx + '" y1="' + base + '" y2="' + (base + 4) + '" stroke="#C9C2B4"/><text x="' + tx + '" y="' + (base + 15) + '" font-size="9" fill="#8A8F96" text-anchor="middle">' + (t * 2) + '</text>'; }
    var fig = 'the illustrative HPLC trace' + (about ? ' for ' + about : '') + ', one tall main peak at ' + F.pct(purity) + ' purity; the small bumps are impurities, and smaller means purer';
    return '<svg class="chrom" viewBox="-10 -6 ' + (W + 20) + ' ' + (H + 18) + '" role="img" aria-label="Illustrative HPLC trace: one main peak, ' + F.pct(purity) + ' purity" data-luca-figure="hplc" data-luca-label="' + esc(fig) + '">' +
      '<line x1="0" x2="' + W + '" y1="' + base + '" y2="' + base + '" stroke="#DCD5C7"/>' + ticks +
      '<path class="trace" d="' + d + '" fill="none" stroke="#1D6A47" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<text x="276" y="14" font-size="10" fill="#14171B" font-weight="600" data-luca-hot data-spot="main|main peak|peak">main peak · ' + F.pct(purity) + '</text><text x="' + W + '" y="' + (H + 10) + '" font-size="9" fill="#8A8F96" text-anchor="end">retention time (min)</text></svg>';
  };
  GS.openCoa = function (opts) {
    // opts: {listing} or {coa}
    var l = opts.listing, coa = opts.coa, month = null, vendor, compound;
    if (l) { var k = GS.coaInfo(l); coa = k.coa || null; month = l.coa; vendor = G.vendor(l.vendor_slug); compound = GS.compoundOf(l); if (!coa) return openPosted(l, k); }
    else { vendor = G.vendor(coa.vendor); compound = G.compound(coa.compound); }
    var ok = coa.status === 'Verified';
    var listings = vendor && compound ? G.listings({ vendor: vendor.slug, compound: compound.slug }) : [];
    var html = '<div class="cert"><div class="c-h"><div class="seal ' + (ok ? '' : 'pending') + '">' + (ok ? IC.shield : IC.clock) + '</div><div><div class="kicker">Certificate of analysis</div><h2>' + esc(coa.compound) + ' · ' + esc(coa.batch) + '</h2>' +
      '<p class="small muted" style="margin-top:4px">' + esc(coa.vendor) + ' · tested by ' + esc(coa.lab) + '</p></div></div>' +
      '<div class="doc"><div class="small muted">HPLC purity</div><div class="bigp"><b>' + F.pct(coa.purity) + '</b><span class="chip ' + (ok ? 'ok' : 'warn') + '">' + (ok ? IC.check + ' Verified by The Grey' : IC.clock + ' Pending The Grey\u2019s check') + '</span></div>' +
      GS.chromatogram(coa.purity, coa.batch + coa.vendor, coa.compound + ' from ' + coa.vendor + ', batch ' + String(coa.batch).replace(/^#/, '')) +
      '<dl class="spec" style="margin-top:10px"><dt>Testing lab</dt><dd>' + esc(coa.lab) + '</dd><dt>Batch / lot</dt><dd>' + esc(coa.batch) + '</dd><dt>Method</dt><dd>HPLC (purity); identity as printed on the report</dd>' +
      (month ? '<dt>Report month</dt><dd>' + esc(month) + '</dd>' : '') + '<dt>Covers</dt><dd>One lot only. Ask for a new report when the lot changes.</dd></dl></div>' +
      '<p class="tiny" style="margin-top:12px">Demo report from the staging dataset, drawn from its COA record. Real COAs load from the vendor API, and the vendor\u2019s original PDF opens here.</p>' +
      '<div class="formacts" style="margin-top:12px">' + (compound ? '<a class="btn pri sm" href="#/compound/' + esc(compound.slug) + '" data-act="modal-close-nav">Compare ' + esc(compound.name) + ' offers</a>' : '') +
      (vendor ? '<a class="btn ghost sm" href="#/vendor/' + esc(vendor.slug) + '" data-act="modal-close-nav">' + esc(vendor.name) + (listings.length ? ' · ' + GS.plural(listings.length, 'listing') : '') + '</a>' : '') + '</div></div>';
    GS.modal(html, 'Lab report: ' + coa.compound + ' ' + coa.batch);
  };
  function openPosted(l, k) {
    var v = G.vendor(l.vendor_slug);
    GS.modal('<div class="cert"><div class="c-h"><div class="seal pending">' + IC.doc + '</div><div><div class="kicker">Lab report on file</div><h2>' + esc(l.compound) + ' ' + esc(GS.sizeLabel(l.size)) + '</h2><p class="small muted" style="margin-top:4px">' + esc(v.name) + ' · report dated ' + esc(k.month) + '</p></div></div>' +
      '<div class="doc plain"><p class="small" style="max-width:34em">' + esc(v.name) + ' has posted a report for this listing. The Grey has not added it to the lab-report library yet, so purity and lab are not shown here. Ask for the PDF before you buy, or pick a listing with a verified report.</p></div>' +
      '<div class="formacts" style="margin-top:14px"><button type="button" class="btn pri sm" data-act="req-report" data-listing="' + esc(l.id) + '">Ask for the PDF</button><a class="btn ghost sm" href="#/compound/' + esc(l.compound_slug) + '?sort=tested" data-act="modal-close-nav">Best-tested offers</a></div></div>', 'Lab report on file');
  }

  /* ---------------- search ---------------- */
  function searchResults(q) {
    var t = q.trim();
    if (!t) return '';
    var brand = GS.brandName(t);
    if (brand) return '<div class="none">Brand-name medicines are not listed on The Grey. Only research compounds are, and they are not the approved products.</div>';
    var r = G.search(t, 6), out = '';
    if (r.compounds.length) out += '<h6>Compounds</h6>' + r.compounds.map(function (c) { var s = GS.cstats(c); return '<a href="#/compound/' + esc(c.slug) + '" data-sr><span class="th">' + GS.vial(c, '10mg', { label: '' }).replace('role="img"', 'aria-hidden="true"') + '</span><span><b>' + esc(c.name) + '</b><br><span class="tiny">' + esc(c.category) + ' · ' + GS.plural(s.vendors, 'vendor') + '</span></span><span class="m tnum">from ' + F.mg(s.min) + '</span></a>'; }).join('');
    if (r.vendors.length) out += '<h6>Vendors</h6>' + r.vendors.map(function (v) { return '<a href="#/vendor/' + esc(v.slug) + '" data-sr>' + GS.mono(v) + '<span><b>' + esc(v.name) + '</b><br><span class="tiny">' + esc(v.region) + '</span></span><span class="m">' + GS.score(v.grey_score, false) + '</span></a>'; }).join('');
    if (!out) out = '<div class="none">No compound or vendor matches \u201c' + esc(t) + '\u201d.</div>';
    out += '<button type="button" class="ask" data-sr data-luca-ask="' + esc(t) + '">' + IC.chat.replace('<svg', '<svg style="width:18px;height:18px"') + ' Ask Luca: \u201c' + esc(t.length > 40 ? t.slice(0, 40) + '…' : t) + '\u201d</button>';
    return out;
  }
  function wireSearch(input) {
    if (input.__wired) return; input.__wired = 1;
    var host = input.closest('[data-search-host]') || input.parentNode, box = null, idx = -1;
    function close() { if (box) { box.remove(); box = null; GS.layout(); } idx = -1; input.setAttribute('aria-expanded', 'false'); }
    function open() {
      var html = searchResults(input.value);
      if (!html) return close();
      if (!box) { box = document.createElement('div'); box.className = 'sresults'; box.id = 'sr-' + Math.random().toString(36).slice(2, 7); box.setAttribute('role', 'listbox'); box.setAttribute('data-luca-avoid', ''); host.appendChild(box); input.setAttribute('aria-controls', box.id); GS.layout(); }
      box.innerHTML = html; idx = -1; input.setAttribute('aria-expanded', 'true');
    }
    input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false');
    input.addEventListener('input', open);
    input.addEventListener('focus', function () { if (input.value) open(); });
    input.addEventListener('blur', function () { setTimeout(close, 180); });
    input.addEventListener('keydown', function (e) {
      var items = box ? $$('[data-sr]', box) : [];
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!items.length) return; e.preventDefault();
        idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach(function (x, i) { x.classList.toggle('on', i === idx); }); items[idx].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        var pick = items[idx >= 0 ? idx : 0];
        if (pick && pick.tagName === 'A') { location.hash = pick.getAttribute('href'); input.blur(); close(); }
        else if (input.value.trim()) { var c = G.findCompound(input.value); GS.go(c ? 'compound' : 'compounds', c ? { slug: c.slug } : { q: input.value.trim() }); input.blur(); close(); }
        GS.closeModal();
      } else if (e.key === 'Escape') { close(); }
    });
    host.addEventListener('mousedown', function (e) { if (box && box.contains(e.target)) e.preventDefault(); });
    host.addEventListener('click', function (e) { var a = e.target.closest('a[data-sr]'); if (a) { close(); input.blur(); GS.closeModal(); } });
  }
  GS.wireSearch = function (root) { $$('input[data-search]', root || document).forEach(wireSearch); };
  function searchSheet() {
    var m = GS.modal('<div class="cert" style="padding-bottom:28px"><div class="kicker">Search</div><h2 style="margin:6px 0 14px">Find a compound or vendor</h2><div data-search-host style="position:relative"><div class="bigsearch" style="margin:0;max-width:none">' + IC.search + '<input type="search" placeholder="Try reta, bpc, Apex…" aria-label="Search compounds and vendors" autocomplete="off" data-search data-luca="search" autofocus></div></div>' +
      '<div class="trending" style="margin-top:14px"><span>Trending</span>' + (G.data.trending_searches || []).map(function (n) { var c = G.compound(n); return c ? '<a href="#/compound/' + esc(c.slug) + '" data-act="modal-close-nav">' + esc(n) + '</a>' : ''; }).join('') + '</div></div>', 'Search');
    m.querySelector('.box').style.alignSelf = 'start';
    GS.wireSearch(m);
  }

  /* ---------------- research-use notice (one time) ----------------
     C3: while it is up, html[data-gate=open] is set, the gate is a modal dialog above everything (z-index 10000, Luca included),
     and every other child of <body> is inert (Luca's root and the switcher too, even when they mount later). On accept:
     the attribute goes, Grey.emit('gate:accepted') and window 'grey:gate' {open:false} fire, then anything Luca asked the
     page to do while the gate was up runs. ?gate=skip behaves as already accepted (not remembered). */
  var gateEl = null, gateInert = [], gateMo = null, gateQueue = [];
  GS.gateOpen = function () { return !!gateEl; };
  GS.whenOpen = function (fn) { if (gateEl) gateQueue.push(fn); else fn(); };
  function gate() {
    if (G.store.get('c.gate', false) || /[?&]gate=skip/.test(location.search)) return;
    var html = '<div class="box">' +
      '<div class="vials" aria-hidden="true">' + GS.vial(G.compound('bpc-157'), '10mg', { label: '' }) + GS.vial(G.compound('retatrutide'), '10mg', { label: '' }) + GS.vial(G.compound('ghk-cu'), '5mg', { label: '' }) + '</div>' +
      '<div class="kicker">Research use only</div><h2 id="gate-h">The Grey lists research materials for laboratories</h2>' +
      '<p id="gate-d">Compounds on The Grey are sold by independent vendors for in-vitro and laboratory research. They are not for human or veterinary use, and not for diagnosis or treatment. Checkout asks for your organisation and a research-use attestation on every order.</p>' +
      '<label class="check" data-luca-noclick><input type="checkbox" data-g data-luca-noclick> <span>I am 21 or older.</span></label>' +
      '<label class="check" data-luca-noclick><input type="checkbox" data-g data-luca-noclick> <span>I understand these products are for laboratory research only, and not for human or veterinary use.</span></label>' +
      '<div class="acts"><button type="button" class="btn pri block" data-g-go data-luca-noclick disabled>Enter the storefront</button><a class="btn ghost block" href="../index.html" data-luca-noclick>Leave</a></div>' +
      '<p class="tiny">Concept preview: your answer is saved only in this browser.</p></div>';
    var g = gateEl = document.createElement('div');
    g.className = 'gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); g.setAttribute('aria-labelledby', 'gate-h'); g.setAttribute('aria-describedby', 'gate-d'); g.setAttribute('data-luca-avoid', '');
    g.innerHTML = html;
    document.documentElement.setAttribute('data-gate', 'open');
    document.body.appendChild(g);
    var inertIt = function (el) { if (!el || el.nodeType !== 1 || el === g || el.tagName === 'SCRIPT' || el.tagName === 'LINK' || el.hasAttribute('inert')) return; el.setAttribute('inert', ''); gateInert.push(el); };
    Array.prototype.forEach.call(document.body.children, inertIt);
    if ('MutationObserver' in window) { gateMo = new MutationObserver(function (ms) { ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, inertIt); }); }); gateMo.observe(document.body, { childList: true }); }
    var boxes = $$('[data-g]', g), go = $('[data-g-go]', g);
    boxes.forEach(function (b) { b.addEventListener('change', function () { go.disabled = !boxes.every(function (x) { return x.checked; }); }); });
    go.addEventListener('click', function () {
      if (!boxes.every(function (x) { return x.checked; })) return;
      G.store.set('c.gate', true);
      if (gateMo) gateMo.disconnect(); gateMo = null;
      gateInert.forEach(function (el) { el.removeAttribute('inert'); }); gateInert = [];
      g.remove(); gateEl = null;
      document.documentElement.removeAttribute('data-gate');
      try { main.focus({ preventScroll: true }); } catch (e) { /* old browsers */ }
      G.emit('gate:accepted');
      try { window.dispatchEvent(new CustomEvent('grey:gate', { detail: { open: false } })); } catch (e) { /* old browsers */ }
      GS.layout();
      var q = gateQueue; gateQueue = []; q.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
    });
    g.addEventListener('keydown', function (e) { if (e.key === 'Tab') trap(e, g); if (e.key === 'Escape') e.stopPropagation(); });
    setTimeout(function () { boxes[0].focus(); }, 80);
    try { window.dispatchEvent(new CustomEvent('grey:gate', { detail: { open: true } })); } catch (e) { /* old browsers */ }
    GS.layout();
  }
  function trap(e, root) {
    var f = $$('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])', root).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }

  /* ---------------- menu ---------------- */
  function closeMenu() { var m = $('#mnav'), b = $('[data-act=menu]'); if (m && !m.hidden) { m.hidden = true; m.removeAttribute('data-luca-avoid'); b.setAttribute('aria-expanded', 'false'); GS.layout(); } }

  /* ---------------- actions ---------------- */
  function rowQty(el, dflt) { var row = el.closest('[data-row]') || el.closest('[data-qty-scope]'); var i = row && row.querySelector('input[data-qty]'); return i ? Math.max(1, parseInt(i.value, 10) || dflt || 1) : (dflt || 1); }
  GS.addToCart = function (id, qty) {
    var l = G.listing(id); if (!l) return;
    var r = G.cart.add(id, qty);
    if (r.ok) { var n = Math.max(qty || 0, GS.moq(l)); G.toast('Added ' + n + ' \u00d7 ' + l.compound + ' ' + GS.sizeLabel(l.size) + ' from ' + l.vendor + ' to your cart', 'ok'); }
    else G.toast(r.error, 'warn');
    return r;
  };
  GS.addToBid = function (compound, size, qty) {
    var r = G.bidList.add({ compound: compound, size: size, qty: qty || 10 });
    if (r.ok) G.toast(r.item.qty + ' \u00d7 ' + r.item.compound + ' ' + GS.sizeLabel(r.item.size) + ' on your Bid List', 'ok');
    else G.toast(r.error, 'warn');
    return r;
  };
  GS.sendBid = function (items, max, keepList) {
    var r = G.bids.create(items || null, { max: max || null, keepList: !!keepList });
    if (!r.ok) { G.toast(r.error, 'warn'); return r; }
    GS.closeDrawer();
    G.toast('Sent to ' + GS.plural(r.request.matched.length, 'vendor') + ' who stock all of it. They have 24 hours to send their offers.', 'ok');
    GS.go('bid', { id: r.request.id });
    return r;
  };
  var ACT = {
    'search-open': function () { closeMenu(); searchSheet(); },
    'bidlist-open': function () { GS.openDrawer('bidlist'); },
    'cart-open': function () { GS.openDrawer('cart'); },
    'drawer-close': function () { GS.closeDrawer(); },
    'drawer-close-nav': function () { lastFocus = null; GS.closeDrawer(); },
    'modal-close': function () { GS.closeModal(); },
    'modal-close-nav': function () { modalFocus = null; GS.closeModal(); },
    'modal-bg': function (el, e) { if (e.target === el) GS.closeModal(); },
    menu: function (el) {
      var m = $('#mnav'); m.hidden = !m.hidden; el.setAttribute('aria-expanded', String(!m.hidden));
      if (m.hidden) m.removeAttribute('data-luca-avoid'); else { m.setAttribute('data-luca-avoid', ''); var a = m.querySelector('a'); if (a) a.focus(); }
      GS.layout();
    },
    'qty-step': function (el) {
      var q = el.closest('.qty').querySelector('input'), min = parseInt(q.min, 10) || 1;
      q.value = Math.max(min, Math.min(9999, (parseInt(q.value, 10) || min) + parseInt(el.getAttribute('data-d'), 10)));
      q.dispatchEvent(new Event('change', { bubbles: true }));
    },
    'cart-add': function (el) { GS.addToCart(el.getAttribute('data-id'), rowQty(el, 1)); },
    'bid-add': function (el) { GS.addToBid(el.getAttribute('data-c'), el.getAttribute('data-s'), el.getAttribute('data-q') ? +el.getAttribute('data-q') : Math.max(10, rowQty(el, 10))); },
    coa: function (el) {
      if (el.hasAttribute('data-listing')) GS.openCoa({ listing: G.listing(el.getAttribute('data-listing')) });
      else GS.openCoa({ coa: G.data.coas[+el.getAttribute('data-coa')] });
    },
    'req-report': function (el) {
      var l = G.listing(el.getAttribute('data-listing')); if (!l) return;
      var t = G.tickets.create({ topic: 'Lab report request', summary: 'Buyer asked ' + l.vendor + ' to post the lab report for ' + l.compound + ' ' + l.size + '.', vendor: l.vendor_slug, priority: 'normal' });
      GS.closeModal();
      G.toast('Request ' + t.id + ' sent to ' + l.vendor + '. We\u2019ll flag the listing when the report is posted.', 'ok');
    },
    'bl-quick': function (el) { GS.addToBid(el.getAttribute('data-c'), '10mg', 10); },
    'bl-rm': function (el) { G.bidList.remove(el.getAttribute('data-c'), el.getAttribute('data-s')); },
    'bl-size': function (el) {
      var c = el.getAttribute('data-c'), s = el.getAttribute('data-s'), to = el.getAttribute('data-to');
      if (s.toLowerCase() === to.toLowerCase()) return;
      var it = G.bidList.items().filter(function (i) { return i.compound === c && i.size === s; })[0]; if (!it) return;
      G.bidList.remove(c, s); G.bidList.add({ compound: c, size: to, qty: it.qty });
    },
    'bl-send': function (el) { GS.sendBid(null, +el.getAttribute('data-max') || null); },
    'bl-clear': function () { G.bidList.clear(); },
    'ct-rm': function (el) { G.cart.remove(el.getAttribute('data-id')); },
    'ct-send': function () { GS.bidFromCart(); },
    'ct-bid': function () { GS.bidFromCart(); },
    'ct-tolist': function () { G.cart.toBidList(); GS.openDrawer('bidlist'); },
    'go': function (el) { GS.go(el.getAttribute('data-route'), JSON.parse(el.getAttribute('data-params') || '{}')); }
  };
  GS.act = function (name, fn) { ACT[name] = fn; };

  function onClick(e) {
    // in-page anchors (skip link etc.) must not hit the router
    var a = e.target.closest('a[href^="#"]');
    if (a && !/^#\//.test(a.getAttribute('href')) && a.getAttribute('href') !== '#') {
      var t = document.getElementById(a.getAttribute('href').slice(1));
      if (t) { e.preventDefault(); t.focus({ preventScroll: false }); t.scrollIntoView({ block: 'start' }); }
    }
    var el = e.target.closest('[data-act]');
    if (el && ACT[el.getAttribute('data-act')]) {
      var name = el.getAttribute('data-act');
      if (name === 'modal-bg' && e.target !== el) { /* click inside the box: fall through */ }
      else { if (el.tagName === 'BUTTON' || name === 'modal-bg') e.preventDefault(); ACT[name](el, e); }
    }
    // Ask Luca fallback when no Luca shell is loaded (shells handle [data-luca-ask] clicks themselves)
    var ask = e.target.closest('[data-luca-ask]');
    if (ask && !window.Luca) { e.preventDefault(); GS.askFallback(ask.getAttribute('data-luca-ask')); }
    // close the mobile menu after picking a link
    if (e.target.closest('#mnav a')) closeMenu();
  }
  GS.ask = function (q) {
    q = String(q || '').trim(); if (!q) return;
    G.emit('luca:ask', { question: q });
    if (!window.Luca) GS.askFallback(q);
  };
  GS.askFallback = function (q) {
    var c = G.findCompound(q), v = G.findVendors(q)[0], ql = q.toLowerCase(), p = {};
    if (/cheap|least|lowest|price|per mg/.test(ql)) p.sort = 'price';
    if (/tested|purity|verified|coa|lab report/.test(ql)) p.sort = 'tested';
    if (/fast|quick|soon/.test(ql)) p.sort = 'fastest';
    if (/worldwide|ship to|ships to/.test(ql)) p.worldwide = '1';
    if (/bid list|bid/.test(ql) && !c) { G.toast('Luca is offline in this preview. Your Bid List is open instead.', 'warn'); GS.openDrawer('bidlist'); return; }
    if (c) { p.slug = c.slug; G.toast('Luca is offline in this preview. Here are every vendor\u2019s ' + c.name + ' offers' + (p.sort ? ', sorted for you' : '') + '.', 'warn'); GS.go('compound', p); }
    else if (v) { G.toast('Luca is offline in this preview. Here is ' + v.name + '.', 'warn'); GS.go('vendor', { slug: v.slug }); }
    else { G.toast('Luca is offline in this preview. Here is the full catalog.', 'warn'); GS.go(/vendor|score/.test(ql) ? 'vendors' : 'compounds', /worldwide/.test(ql) ? { worldwide: '1' } : {}); }
  };
  function onChange(e) {
    var t = e.target;
    if (t.matches('input[data-bl-c]')) { G.bidList.setQty(t.getAttribute('data-bl-c'), t.getAttribute('data-bl-s'), Math.max(1, parseInt(t.value, 10) || 1)); return; }
    if (t.matches('input[data-ct-id]')) { var l = G.listing(t.getAttribute('data-ct-id')); G.cart.setQty(t.getAttribute('data-ct-id'), Math.max(GS.moq(l), parseInt(t.value, 10) || 1)); return; }
    if (t.matches('input[data-qty]')) { var min = parseInt(t.min, 10) || 1; if ((parseInt(t.value, 10) || 0) < min) t.value = min; }
  }
  function onSubmit(e) {
    var f = e.target;
    if (f.getAttribute('data-form') === 'bl-add') {
      e.preventDefault();
      var c = f.elements.c.value, s = f.elements.s.value;
      if (!c) { f.elements.c.focus(); G.toast('Pick a compound first', 'warn'); return; }
      GS.addToBid(c, s, 10);
    }
    if (f.getAttribute('data-form') === 'ask') {
      e.preventDefault();
      var q = f.elements.q.value.trim(); if (!q) { f.elements.q.focus(); return; }
      GS.ask(q); f.elements.q.value = '';
    }
  }
  function onKey(e) {
    if (gateEl) return;   // the entry gate handles its own keys
    if (e.key === 'Escape') {
      if ($('#modal-host').firstChild) { GS.closeModal(); return; }
      if (openDrawer) { GS.closeDrawer(); return; }
      closeMenu();
    }
    if (e.key === 'Tab') {
      if ($('#modal-host').firstChild) trap(e, $('#modal-host'));
      else if (openDrawer) trap(e, $('#drawer-' + openDrawer));
    }
    if (e.key === '/' && !/input|textarea|select/i.test((document.activeElement || {}).tagName || '')) {
      var hs = $('.hsearch input'); if (hs && hs.offsetParent) { e.preventDefault(); hs.focus(); } else { e.preventDefault(); searchSheet(); }
    }
  }

  /* ---------------- spotlight ----------------
     GreyPage.spotlight(key, item, {ms}) lights one item inside a figure so Luca can show it, not just the whole chart:
       heatmap   'US' | 'United States'        rankings  vendor slug | name     rising  compound slug | name
       spread    compound slug | name          signals   0-based index | label   score | score:<slug>  'testing' | 'COA freshness'
       bidboard  bid id | vendor slug | name   hplc      'main' (the main peak)
     Items carry data-spot="<id>|<alias>|…" (lower-case words). It returns the lit element (null when the figure or the
     item isn't on this page), lights its twins too (the heat-map dot and its row in the country list), and runs the
     page's own hook (the heat map opens its tooltip). spotlight(key) / spotlight() clears it, as does any route change
     or a new spotlight. {ms} clears it after that long. */
  var spotHooks = {}, lit = null, litT = 0;
  GS.spot = function (key, hook) { if (hook) spotHooks[key] = hook; else delete spotHooks[key]; };
  function spotNorm(s) { return String(s == null ? '' : s).toLowerCase().replace(/&/g, ' and ').replace(/[\u2019']/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  GS.spotTokens = function () { return Array.prototype.slice.call(arguments).filter(function (x) { return x != null && x !== ''; }).map(spotNorm).join('|'); };
  function spotRoot(key) {
    var cands = [];
    if (/^score(:|$)/.test(key)) cands = $$(key === 'score' ? '[data-luca^="score:"]' : '[data-luca="' + CSS.escape(key) + '"]');
    else cands = $$('[data-luca="' + CSS.escape(key) + '"],[data-luca-figure="' + CSS.escape(key) + '"]');
    var layer = GS.modalOpen() ? $('#modal-host') : null;
    if (layer) { var inL = cands.filter(function (e) { return layer.contains(e); }); if (inL.length) return inL[0]; }
    return cands.filter(visible)[0] || cands[0] || null;
  }
  /* unspot() clears whatever is lit; unspot('rankings') only clears a spotlight in that figure (a re-sort of the
     rankings must not put out the heat map's) */
  GS.unspot = function (onlyKey) {
    if (onlyKey && (!lit || lit.key !== String(onlyKey).split(':')[0])) return;
    clearTimeout(litT); litT = 0;
    if (!lit) return;
    var was = lit; lit = null;
    was.els.forEach(function (e) { e.classList.remove('is-lit', 'lit-keep'); });
    var h = spotHooks[was.key]; if (h && h.off) { try { h.off(was.id); } catch (e) { console.error(e); } }
  };
  function spotToks(e) { return e.getAttribute('data-spot').split('|'); }
  GS.spotlight = function (key, item, opts) {
    opts = opts || {};
    GS.unspot();
    key = String(key == null ? '' : key).trim();
    if (!key || item == null || item === '') return null;
    var base = key.split(':')[0], root = spotRoot(key), want = spotNorm(item);
    if (!root || !want) return null;
    var all = $$('[data-spot]', root), toks = spotToks;
    var hit = all.filter(function (e) { return toks(e).indexOf(want) >= 0; })[0] ||
      all.filter(function (e) { return toks(e).some(function (t) { return t.indexOf(want) === 0; }); })[0] ||
      (want.length >= 3 ? all.filter(function (e) { return toks(e).some(function (t) { return t.indexOf(want) >= 0; }); })[0] : null);
    if (!hit) return null;
    var id = toks(hit)[0], els = all.filter(function (e) { return toks(e)[0] === id; });
    els.forEach(function (e) { e.classList.add('is-lit'); });
    lit = { key: base, full: key, id: id, els: els };
    var h = spotHooks[base]; if (h && h.on) { try { h.on(id, els); } catch (e) { console.error(e); } }
    if (opts.ms > 0) litT = setTimeout(GS.unspot, opts.ms);
    var shown = els.filter(visible)[0] || els[0];
    // {scroll: true}: bring the lit item to the middle of the screen (the heat map's row on a phone, a bid far down the board)
    if (opts.scroll && shown) { try { shown.scrollIntoView({ block: 'center', behavior: RM ? 'auto' : 'smooth' }); } catch (e) { shown.scrollIntoView(); } }
    return shown;
  };
  /* a same-route refresh re-renders the page (a bid landing re-draws the whole bid board): light the same item again,
     quietly (no second fade-in), or let it go if the item is gone (that bid closed, the figure left the page) */
  function relight() {
    if (!lit) return;
    var root = spotRoot(lit.full || lit.key);
    var els = root ? $$('[data-spot]', root).filter(function (e) { return spotToks(e)[0] === lit.id; }) : [];
    if (!els.length) { var was = lit; lit = null; clearTimeout(litT); litT = 0; var h0 = spotHooks[was.key]; if (h0 && h0.off) { try { h0.off(was.id); } catch (e) { console.error(e); } } return; }
    els.forEach(function (e) { e.classList.add('is-lit', 'lit-keep'); });
    lit.els = els;
    var h = spotHooks[lit.key]; if (h && h.on) { try { h.on(lit.id, els); } catch (e) { console.error(e); } }
  }

  /* ---------------- GreyPage adapter ---------------- */
  function visible(el) {
    if (!el) return false;
    if (el.closest('[aria-hidden="true"]') || el.closest('[hidden]')) return false;
    var r = el.getClientRects(); return r.length > 0 && r[0].width > 0;
  }
  var FILTER_ROUTES = { vendors: 1, compounds: 1, compound: 1, coas: 1 };
  window.GreyPage = {
    option: 'c', name: 'Storefront', route: parse(location.hash).route, params: parse(location.hash).params,
    /* a scripted go always shows the page itself: going to the page you are already on still closes a dialog, drawer or
       menu left over it (a real route change does that in render) */
    go: function (route, params) { GS.whenOpen(function () { if (location.hash === href(route, params)) closeLayers(); GS.go(route, params); }); },
    href: function (route, params) { return href(route, params); },
    /* C1: 'bidlist' / 'cart' give the open drawer panel while it is open, else the header button. With a drawer or
       dialog open, any other key prefers a match inside it; otherwise the first visible match (hidden ones skipped). */
    target: function (key) {
      key = String(key || '');
      var sel = '[data-luca="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"]';
      if (key === 'bidlist' || key === 'cart') {
        if (openDrawer === key) return $('#drawer-' + key);
        var hb = $('.hdr [data-luca="' + key + '"]'); if (hb && visible(hb)) return hb;
      }
      var all = $$(sel), vis = all.filter(visible);
      var layer = ($('#modal-host') && $('#modal-host').firstChild) || (openDrawer && $('#drawer-' + openDrawer));
      if (layer) { var inside = vis.filter(function (e) { return layer.contains(e); }); if (inside.length) return inside[0]; }
      if (vis.length) return vis[0];
      if (/^nav:/.test(key)) {   // phone: the link inside the open menu, else the menu button
        var mn = $('#mnav'), ml = mn && !mn.hidden ? $('a[data-route="' + key.slice(4) + '"]', mn) : null;
        if (ml && visible(ml)) return ml;
        return visible($('[data-act=menu]')) ? $('[data-act=menu]') : $('.brand');
      }
      if (key === 'search') return $('[data-act=search-open]');
      if (/^listing:/.test(key)) { var l = G.listing(key.slice(8)); if (l) { var cEl = $$('[data-luca="compound:' + l.compound_slug + '"]').filter(visible)[0]; if (cEl) return cEl; } }
      return all[0] || null;
    },
    openBidList: function () { GS.whenOpen(function () { GS.openDrawer('bidlist'); }); },
    openCart: function () { GS.whenOpen(function () { GS.openDrawer('cart'); }); },
    closeDrawers: function () { GS.closeDrawer(); },
    /* the dialog, drawer, phone menu and spotlight, all at once (the research-use gate is never closed this way) */
    closeLayers: function () { closeLayers(); },
    /* light one item inside a figure (see GS.spotlight above); returns the element or null */
    spotlight: function (key, item, opts) { return GS.spotlight(key, item, opts); },
    /* what's waiting on the visitor before an order exists: a bid they started accepting whose research-use form isn't
       confirmed yet. {kind: 'accept', reqId, bidId, vendor, vendorName, total, formOpen, form} or null. Luca reads it
       so "track my order" can say the order starts once that form is confirmed (C3: no order before attestation). */
    pending: function () { return GS.pendingAccept ? GS.pendingAccept() : null; },
    /* every demo order in this browser, newest first: checkout orders (one per vendor) and accepted bids.
       [{id, kind: 'checkout'|'bid', vendor, vendorName, total, at, attested, tracking, items}] */
    orders: function () { return GS.allOrders ? GS.allOrders() : []; },
    /* filter({compound, size, minScore, region, worldwide, inStock, sort}) — routes to the compound page when a compound is given, else the vendor directory */
    filter: function (p) {
      if (GS.gateOpen()) { GS.whenOpen(function () { window.GreyPage.filter(p); }); return; }
      p = Object.assign({}, p || {});
      var sortMap = { price: 'price', score: 'score', purity: 'tested', tested: 'tested', ship: 'fastest', fastest: 'fastest' };
      if (p.sort) p.sort = sortMap[p.sort] || p.sort;
      var q = {};
      Object.keys(p).forEach(function (k) { if (p[k] != null && p[k] !== '' && p[k] !== false) q[k] = p[k]; });
      if (q.compound) {
        var c = G.compound(q.compound); delete q.compound;
        if (c) { q.slug = c.slug; if (q.size) q.size = String(q.size).replace(/\s+/g, '').toLowerCase().replace(/^(\d+)$/, '$1mg'); return GS.go('compound', q); }
      }
      if (q.category) return GS.go('compounds', { cat: q.category });
      delete q.size;
      if (q.sort === 'tested') q.sort = 'purity'; if (q.sort === 'fastest') q.sort = 'score';
      return GS.go('vendors', q);
    }
  };

  /* ---------------- boot ---------------- */
  GS.boot = function () {
    main = $('#main');
    GS.vialDefs();
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', function () { if (/^#\//.test(location.hash) || location.hash === '' || location.hash === '#') render(); });
    GS.wireSearch(document);
    G.on('bidlist:change', function () { paintCounts(); paintDrawer(); });
    G.on('cart:change', function () { paintCounts(); paintDrawer(); });
    ['bid:request', 'bid:new', 'bid:revised', 'bid:declined', 'bid:accepted', 'bid:expired', 'bid:closed'].forEach(function (evt) { G.on(evt, paintLive); });
    G.on('*', function (evt, payload) {
      var d = cur.def; if (!d) return;
      if (d.onEvent) { try { d.onEvent(evt, payload); } catch (e) { console.error(e); } }
      else if (d.events && d.events.indexOf(evt) >= 0) GS.refresh();
    });
    // C1: Grey.toast() notes appear top-center; mark them as avoid zones and tell the shells when they come and go
    if ('MutationObserver' in window) new MutationObserver(function (ms) {
      var hit = false;
      ms.forEach(function (m) {
        Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && n.classList.contains('grey-toast')) { n.setAttribute('data-luca-avoid', ''); hit = true; } });
        Array.prototype.forEach.call(m.removedNodes, function (n) { if (n.nodeType === 1 && n.classList.contains('grey-toast')) hit = true; });
      });
      if (hit) GS.layout();
    }).observe(document.body, { childList: true });
    if (GS.guardAccept) GS.guardAccept();
    hoistAsk();
    paintCounts(); paintLive();
    render({ initial: true });
    gate();
    if (window.LucaLoader && LucaLoader.ready) LucaLoader.ready.then(function () { GS.paintFaces(); });
    window.addEventListener('load', function () { GS.paintFaces(); });
  };
})();

/* The Grey concept preview: shared core (window.Grey).
   Data access, fuzzy compound search, Bid List, bid requests with simulated vendor bids, a multi-vendor cart,
   formatting and a tiny event bus. Every option (a, b, c) and both Lucas use this; nothing here touches the DOM
   except Grey.root and Grey.toast. Load after grey-data.js. No network calls; state lives in localStorage. */
(function () {
  'use strict';
  var D = window.GREY_DATA;
  var SCORE_FLOOR = 5.0;
  var VALUE_PRICE = 0.65, VALUE_SCORE = 0.35;      // one "best value" rule everywhere: bid lists, bids, picks
  var PLACEHOLDER = { 'grey-demo-peptides': 1 };   // staging's own test vendor: listed in the directory, never recommended   // "top N" bid sends skip vendors under this Grey Score unless they are named
  if (!D) { console.error('grey-core: load shared/grey-data.js first'); return; }

  // ---- site root (works on a local server and under a GitHub Pages sub-path) ----
  var me = document.currentScript && document.currentScript.src;
  var root = me ? me.replace(/shared\/grey-core\.js.*$/, '') : '/';

  // ---- events ----
  var subs = {};
  function on(evt, fn) { (subs[evt] = subs[evt] || []).push(fn); return function () { off(evt, fn); }; }
  function off(evt, fn) { subs[evt] = (subs[evt] || []).filter(function (f) { return f !== fn; }); }
  function emit(evt, payload) {
    (subs[evt] || []).slice().forEach(function (f) { try { f(payload); } catch (e) { console.error(e); } });
    (subs['*'] || []).slice().forEach(function (f) { try { f(evt, payload); } catch (e) { console.error(e); } });
  }

  // ---- storage ----
  var NS = 'grey.v1.';
  var store = {
    get: function (k, dflt) { try { var v = localStorage.getItem(NS + k); return v == null ? dflt : JSON.parse(v); } catch (e) { return dflt; } },
    set: function (k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };

  // ---- formatting ----
  var fmt = {
    usd: function (n, dp) { if (n == null || isNaN(n)) return '—'; dp = dp == null ? 2 : dp; return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }); },
    usd0: function (n) { return fmt.usd(n, 0); },
    mg: function (n) { return n == null ? '—' : fmt.usd(n) + '/mg'; },
    score: function (n) { return n == null ? '—' : Number(n).toFixed(1); },
    pct: function (n, dp) { return n == null ? '—' : Number(n).toFixed(dp == null ? 1 : dp) + '%'; },
    plural: function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); },
    ago: function (ts) {
      var s = Math.max(1, Math.round((Date.now() - ts) / 1000));
      if (s < 60) return s + 's ago'; var m = Math.round(s / 60); if (m < 60) return m + 'm ago';
      var h = Math.round(m / 60); if (h < 48) return h + 'h ago'; return Math.round(h / 24) + 'd ago';
    },
    left: function (ms) { ms = Math.max(0, ms || 0); var h = Math.floor(ms / 3600e3), m = Math.floor(ms % 3600e3 / 60e3); return h ? h + 'h ' + (m < 10 ? '0' : '') + m + 'm' : m ? m + 'm' : Math.ceil(ms / 1000) + 's'; },
    clock: function (ms) { ms = Math.max(0, ms || 0); var t = Math.floor(ms / 1000), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), x = t % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m + ':' + (x < 10 ? '0' : '') + x; },
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    scoreBand: function (g) { return g >= 8 ? 'excellent' : g >= 6.5 ? 'strong' : g >= 5 ? 'fair' : g >= 3.5 ? 'watch' : 'high-risk'; },
    scoreLabel: function (g) { return { excellent: 'Excellent', strong: 'Strong', fair: 'Fair', watch: 'Watch', 'high-risk': 'High risk' }[fmt.scoreBand(g)]; }
  };

  // ---- indexes ----
  var vendors = D.vendors, compounds = D.compounds;
  var vBySlug = {}, vByName = {}, cBySlug = {}, cByName = {}, lById = {};
  vendors.forEach(function (v) { vBySlug[v.slug] = v; vByName[v.name.toLowerCase()] = v; v.listings.forEach(function (l) { lById[l.id] = l; }); });
  compounds.forEach(function (c) { cBySlug[c.slug] = c; cByName[c.name.toLowerCase()] = c; });
  var allListings = [].concat.apply([], vendors.map(function (v) { return v.listings; }));

  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9+]+/g, ''); }
  var aliasIndex = [];   // [normAlias, compound], longest first
  compounds.forEach(function (c) {
    [c.name, c.slug].concat(c.aliases || []).forEach(function (a) { aliasIndex.push([norm(a), c]); });
  });
  aliasIndex.sort(function (a, b) { return b[0].length - a[0].length; });

  function lev(a, b) {   // small edit distance for typo tolerance
    if (Math.abs(a.length - b.length) > 2) return 9;
    var m = [], i, j;
    for (i = 0; i <= a.length; i++) { m[i] = [i]; }
    for (j = 0; j <= b.length; j++) { m[0][j] = j; }
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++)
      m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  }

  /* findCompounds(text) -> [{compound, index, match}] every compound mentioned in free text, in order of appearance.
     Word-level matching so "tb" only matches as a word; tolerant of typos for words of 6+ letters. */
  function findCompounds(text) {
    var t = String(text || '').toLowerCase();
    var found = [], used = {};
    // phrase pass (multi-word aliases and names with punctuation)
    aliasIndex.forEach(function (pair) {
      var a = pair[0], c = pair[1]; if (used[c.slug] || a.length < 2) return;
      var tn = t.replace(/[^a-z0-9+ ]+/g, ' ');
      var words = tn.split(/\s+/);
      for (var w = 0; w < words.length; w++) {
        for (var span = 1; span <= 3 && w + span <= words.length; span++) {
          var chunk = norm(words.slice(w, w + span).join(''));
          if (!chunk) continue;
          var hit = chunk === a || (a.length >= 6 && chunk.length >= 6 && lev(chunk, a) <= (a.length >= 9 ? 2 : 1));
          if (hit) { used[c.slug] = 1; found.push({ compound: c, index: w, match: words.slice(w, w + span).join(' ') }); return; }
        }
      }
    });
    return found.sort(function (x, y) { return x.index - y.index; });
  }
  function findCompound(text) { var f = findCompounds(text); return f.length ? f[0].compound : null; }

  /* findVendors(text) -> vendors whose name (or distinctive first word) appears in the text */
  function findVendors(text) {
    var t = ' ' + String(text || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ') + ' ';
    var out = [];
    vendors.forEach(function (v) {
      var n = v.name.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ');
      var first = n.split(' ')[0];
      var generic = /^(the|grey|pure|bio|lab|labs|research|peptide|peptides)$/.test(first);
      if (t.indexOf(' ' + n + ' ') >= 0 || (!generic && first.length >= 4 && t.indexOf(' ' + first + ' ') >= 0)) out.push(v);
    });
    return out;
  }

  /* listings(query) query: {compound (name|slug|object), size ('10mg'|10), vendor (slug), inStock (bool), minScore (num), region, worldwide (bool), sort ('price'|'score'|'purity'|'ship')} */
  function listings(q) {
    q = q || {};
    var cname = q.compound ? (typeof q.compound === 'object' ? q.compound.name : (cBySlug[q.compound] || cByName[String(q.compound).toLowerCase()] || findCompound(q.compound) || {}).name) : null;
    var size = q.size ? String(q.size).replace(/\s+/g, '').toLowerCase().replace(/^(\d+)$/, '$1mg') : null;
    var r = allListings.filter(function (l) {
      var v = vBySlug[l.vendor_slug];
      if (cname && l.compound !== cname) return false;
      if (size && l.size.toLowerCase() !== size) return false;
      if (q.vendor && l.vendor_slug !== q.vendor) return false;
      if (!q.vendor && !q.includePlaceholder && PLACEHOLDER[l.vendor_slug]) return false;   // staging's placeholder vendor never wins a pick
      if (q.inStock && !l.in_stock) return false;
      if (q.minScore != null && v.grey_score < q.minScore) return false;
      if (q.region && v.region !== q.region) return false;
      if (q.worldwide && !v.ships_worldwide) return false;
      return true;
    });
    var sorters = {
      price: function (a, b) { return a.price_mg - b.price_mg; },
      score: function (a, b) { return vBySlug[b.vendor_slug].grey_score - vBySlug[a.vendor_slug].grey_score || a.price_mg - b.price_mg; },
      purity: function (a, b) { return (bestCoa(b) || {}).purity - (bestCoa(a) || {}).purity || 0; },
      ship: function (a, b) { return vBySlug[a.vendor_slug].ship_days[0] - vBySlug[b.vendor_slug].ship_days[0] || a.price_mg - b.price_mg; }
    };
    if (q.sort && sorters[q.sort]) r.sort(sorters[q.sort]);
    return r;
  }

  function coas(q) {
    q = q || {};
    var cname = q.compound ? ((typeof q.compound === 'object' ? q.compound : (cBySlug[q.compound] || cByName[String(q.compound).toLowerCase()] || findCompound(q.compound))) || {}).name : null;
    var vname = q.vendor ? (vBySlug[q.vendor] || {}).name : null;
    var r = D.coas.filter(function (c) {
      if (cname && c.compound !== cname) return false;
      if (vname && c.vendor !== vname) return false;
      if (q.status && c.status !== q.status) return false;
      if (q.lab && c.lab !== q.lab) return false;
      if (q.minPurity != null && c.purity < q.minPurity) return false;
      return true;
    });
    if (q.sort === 'purity') r.sort(function (a, b) { return b.purity - a.purity; });
    if (q.sort === 'purity-asc') r.sort(function (a, b) { return a.purity - b.purity; });
    return r;
  }
  function bestCoa(listing) {
    var v = vBySlug[listing.vendor_slug];
    var r = D.coas.filter(function (c) { return c.vendor === v.name && c.compound === listing.compound; });
    r.sort(function (a, b) { return b.purity - a.purity; });
    return r[0] || null;
  }

  /* bestValue(compound | listings[], {size, country, minScore}) -> {pick, top, ranked, value(l), floorOK, hasCoa, topHasCoa} | null
     The Grey's value rule for one compound: 65% price per mg (against the lowest in the pool) and 35% Grey Score, among
     vendors at SCORE_FLOOR+ (everyone, on price alone, if none is). Round 2b (D5): a value pick should have a (demo) COA
     on file, so when the top value has none, `pick` is the best value that has one and `top` keeps the absolute best.
     Luca's "best value" and any page badge that says "Luca's pick" should both read `pick`. */
  function hasCoa(l) { return !!(l && (l.coa || bestCoa(l))); }
  function bestValue(q, opts) {
    opts = opts || {};
    var pool = Array.isArray(q) ? q.slice() : listings({ compound: q, size: opts.size, inStock: true, minScore: opts.minScore });
    if (opts.country) { var ok = {}; shipsTo(opts.country).forEach(function (v) { ok[v.slug] = 1; }); pool = pool.filter(function (l) { return ok[l.vendor_slug]; }); }
    pool = pool.filter(function (l) { return l && vBySlug[l.vendor_slug] && !PLACEHOLDER[l.vendor_slug]; });
    if (!pool.length) return null;
    var good = pool.filter(function (l) { return vBySlug[l.vendor_slug].grey_score >= SCORE_FLOOR; });
    var base = good.length ? good : pool, lo = Math.min.apply(null, base.map(function (l) { return l.price_mg; }));
    var value = function (l) { return good.length ? (lo / l.price_mg) * VALUE_PRICE + (vBySlug[l.vendor_slug].grey_score / 10) * VALUE_SCORE : lo / l.price_mg; };
    var ranked = base.slice().sort(function (a, b) { return value(b) - value(a) || a.price_mg - b.price_mg; });
    var top = ranked[0], withCoa = ranked.filter(hasCoa)[0] || null, pick = hasCoa(top) || !withCoa ? top : withCoa;
    return { pick: pick, top: top, ranked: ranked, value: value, floorOK: good.length > 0, hasCoa: hasCoa(pick), topHasCoa: hasCoa(top) };
  }

  function cheapest(compound, size, opts) {
    opts = opts || {};
    var r = listings({ compound: compound, size: size, inStock: opts.inStock !== false, minScore: opts.minScore, sort: 'price' });
    return r[0] || null;
  }

  /* bestTested(compound?) -> vendors ranked by testing evidence: verified COA purity for that compound if given,
     otherwise vendor average purity weighted by the testing dimension of the Grey Score. */
  function bestTested(compound, n) {
    var c = compound ? (typeof compound === 'object' ? compound : findCompound(compound) || cBySlug[compound]) : null;
    var rows;
    if (c) {
      rows = coas({ compound: c, status: 'Verified', sort: 'purity' }).map(function (x) { return { vendor: vByName[x.vendor.toLowerCase()], coa: x, purity: x.purity }; })
        .filter(function (r) { return r.vendor; });
    } else {
      rows = vendors.filter(function (v) { return v.avg_purity; }).map(function (v) {
        var t = v.score_dims.filter(function (d) { return d.key === 'testing'; })[0].value;
        return { vendor: v, purity: v.avg_purity, testing: t, rank: v.avg_purity + t / 10 };
      }).sort(function (a, b) { return b.rank - a.rank; });
    }
    var seen = {}, out = [];
    rows.forEach(function (r) { if (!seen[r.vendor.slug] && !PLACEHOLDER[r.vendor.slug]) { seen[r.vendor.slug] = 1; out.push(r); } });
    return out.slice(0, n || 5);
  }

  function shipsTo(country) {
    var c = String(country || '').toLowerCase();
    return vendors.filter(function (v) { return v.ships_worldwide || v.region.toLowerCase() === c; })
      .sort(function (a, b) { return (b.region.toLowerCase() === c) - (a.region.toLowerCase() === c) || b.grey_score - a.grey_score; });
  }

  function rankedVendors(by) {
    var r = vendors.slice();
    if (by === 'name') r.sort(function (a, b) { return a.name.localeCompare(b.name); });
    else if (by === 'price') r.sort(function (a, b) { return (a.min_price_mg || 99) - (b.min_price_mg || 99); });
    else if (by === 'purity') r.sort(function (a, b) { return (b.avg_purity || 0) - (a.avg_purity || 0); });
    else r.sort(function (a, b) { return b.grey_score - a.grey_score || a.name.localeCompare(b.name); });
    return r;
  }

  /* search(text) -> {compounds, vendors, listings} for instant search boxes and Luca */
  function search(text, limit) {
    var t = String(text || '').trim(); limit = limit || 8;
    if (!t) return { compounds: [], vendors: [], listings: [] };
    var tl = t.toLowerCase();
    var cs = findCompounds(t).map(function (f) { return f.compound; });
    compounds.forEach(function (c) { if (cs.indexOf(c) < 0 && (c.name.toLowerCase().indexOf(tl) >= 0 || c.category.toLowerCase().indexOf(tl) >= 0)) cs.push(c); });
    var vs = findVendors(t);
    vendors.forEach(function (v) { if (vs.indexOf(v) < 0 && (v.name.toLowerCase().indexOf(tl) >= 0 || v.region.toLowerCase().indexOf(tl) >= 0)) vs.push(v); });
    var ls = cs.length ? listings({ compound: cs[0], inStock: true, sort: 'price' }) : [];
    return { compounds: cs.slice(0, limit), vendors: vs.slice(0, limit), listings: ls.slice(0, limit) };
  }

  /* ---- Bid List (items: {compound, size, qty}) ---- */
  var bidList = store.get('bidlist', []);
  function saveBidList() { store.set('bidlist', bidList); emit('bidlist:change', bidList.slice()); }
  var BidList = {
    items: function () { return bidList.slice(); },
    count: function () { return bidList.length; },
    vials: function () { return bidList.reduce(function (s, i) { return s + i.qty; }, 0); },
    add: function (item) {   // {compound (name|slug), size, qty}
      var c = typeof item.compound === 'object' ? item.compound : (cBySlug[item.compound] || cByName[String(item.compound).toLowerCase()] || findCompound(item.compound));
      if (!c) return { ok: false, error: 'Unknown compound: ' + item.compound };
      var size = item.size ? String(item.size).replace(/\s+/g, '').toLowerCase().replace(/^(\d+)$/, '$1mg') : c.sizes[c.sizes.length - 1].toLowerCase();
      if (c.sizes.map(function (s) { return s.toLowerCase(); }).indexOf(size) < 0) return { ok: false, error: c.name + ' is listed in ' + c.sizes.join(' and ') + ' only.', compound: c };
      var qty = Math.max(1, Math.min(9999, parseInt(item.qty, 10) || 1));
      var ex = bidList.filter(function (i) { return i.compound === c.name && i.size.toLowerCase() === size; })[0];
      if (ex) ex.qty = item.replace ? qty : ex.qty + qty;
      else { if (bidList.length >= 20) return { ok: false, error: 'A Bid List holds up to 20 items.' }; bidList.push({ compound: c.name, size: size.replace('mg', 'mg'), qty: qty }); }
      saveBidList(); return { ok: true, item: ex || bidList[bidList.length - 1] };
    },
    setQty: function (compound, size, qty) { bidList.forEach(function (i) { if (i.compound === compound && i.size === size) i.qty = Math.max(1, parseInt(qty, 10) || 1); }); saveBidList(); },
    remove: function (compound, size) { bidList = bidList.filter(function (i) { return !(i.compound === compound && (!size || i.size === size)); }); saveBidList(); },
    clear: function () { bidList = []; saveBidList(); },
    /* match(items?) -> {vendors: [{vendor, lines:[{item, listing}], total, estShipDays}], blocking: [{item, carriedBy}]}
       Matched = an in-stock listing of every item (the staging rule). Totals use listing prices (first bids are locked to them). */
    match: function (items) {
      items = items || bidList;
      var res = [], blocking = [];
      vendors.forEach(function (v) {
        var lines = [], ok = true;
        items.forEach(function (it) {
          var l = v.listings.filter(function (x) { return x.compound === it.compound && x.size.toLowerCase() === it.size.toLowerCase() && x.in_stock; })[0];
          if (l) lines.push({ item: it, listing: l, subtotal: +(l.price_vial * it.qty).toFixed(2) }); else ok = false;
        });
        if (ok && items.length) res.push({ vendor: v, lines: lines, total: +lines.reduce(function (s, x) { return s + x.subtotal; }, 0).toFixed(2), estShipDays: v.ship_days });
      });
      items.forEach(function (it) {
        var carriers = vendors.filter(function (v) { return v.listings.some(function (x) { return x.compound === it.compound && x.size.toLowerCase() === it.size.toLowerCase() && x.in_stock; }); });
        if (!res.length) blocking.push({ item: it, carriedBy: carriers.length });
      });
      /* rank by value (65% price vs the cheapest full fill, 35% Grey Score); vendors under the Grey Score floor sort last
         and are skipped by Bids.create's "top N" unless named explicitly */
      res = res.filter(function (m) { return !PLACEHOLDER[m.vendor.slug]; });
      var pool = res.filter(function (m) { return m.vendor.grey_score >= SCORE_FLOOR; }); if (!pool.length) pool = res;
      var lo = pool.length ? Math.min.apply(null, pool.map(function (m) { return m.total; })) : 0;
      res.forEach(function (m) { m.value = +((lo / m.total) * VALUE_PRICE + (m.vendor.grey_score / 10) * VALUE_SCORE).toFixed(4); m.belowFloor = m.vendor.grey_score < SCORE_FLOOR; });
      res.sort(function (a, b) { return (a.belowFloor - b.belowFloor) || (b.value - a.value) || (a.total - b.total); });
      return { vendors: res, blocking: blocking, floor: SCORE_FLOOR, belowFloor: res.filter(function (m) { return m.belowFloor; }).length };
    }
  };

  /* ---- Bid requests (round 3: the client's bidding rules) ----
     The buyer never names a price. A request goes to every matched vendor (an in-stock listing of every item); each
     vendor answers with its OWN offer, always at or under its listed prices: a lower price, a % off the whole order,
     free shipping, or a price that beats the lowest listing on The Grey. Vendors get 24 hours (BID_WINDOW_MS).
     - accept(bidId) works the moment an offer lands (no waiting for the others). It closes the request; every other
       vendor's offer turns 'closed' with closedReason 'won-by-another' (vendors are told only "won by another vendor").
     - decline(bidId) = go back to that vendor: it may send one better offer (revised, 3-8% lower). A vendor answering
       on the Vendor Desk (Desk.open reserved it) answers by hand instead.
     - When the 24 hours run out without an accepted offer the request comes back to the buyer: status 'expired',
       open offers expire too. Then buyAtList(id) (listed prices, into the cart) or resubmit(id) (same items, new
       24 hours). expire(id) is the demo's "skip ahead 24 hours".
     Demo speed: offers land within seconds; each carries respondedMin (simulated reply time) for the copy.
     create(items?, opts?) -> {ok, request} | {ok:false, error, blocking?}. opts: vendors (slugs), max, includeAll,
       keepList, source ('bidlist' | 'checkout' | 'resubmit' | 'luca').
     Request: {id, items, matched, bids, status 'open'|'accepted'|'expired'|'cancelled', createdAt, expiresAt,
       lowestListed, lowestVendor, source, acceptedBid?, acceptedAt?, order?, resubmittedAs?, resubmitOf?, fallback?}
     Bid: {id, requestId, vendor, vendorName, greyScore, lines[{compound, size, qty, unit, subtotal, price_mg, list}],
       subtotal, shipping, total, listTotal, saved, savedPct, beatsLowest, offer {kind, label}, note, respondedMin,
       leadDays, terms, revised, savedVsFirst, fromDesk, status 'open'|'accepted'|'declined'|'closed'|'expired',
       closedReason?, at}
     Events: bid:request, bid:new, bid:revised, bid:declined, bid:accepted, bid:expired, bid:closed, bid:fallback. */
  var HOUR = 3600e3, DAY = 24 * HOUR, BID_WINDOW_MS = DAY;
  var requests = store.get('bidrequests', []);
  function saveReqs() { store.set('bidrequests', requests); }
  var timers = {};
  function seeded(s) { var x = 0; for (var i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b) >>> 0; x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35) >>> 0; x ^= x >>> 16; return function () { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
  function r2(n) { return +(+n).toFixed(2); }
  function shipFor(reqId, v) { var r0 = seeded(reqId + v.slug); return v.ships_worldwide ? [18, 25, 35, 45][Math.floor(r0() * 4)] : [12, 15, 20][Math.floor(r0() * 3)]; }
  var NOTES = [
    'Fresh lot, COA dated this quarter. Ships within 48 hours.', 'We hold this price for the full 24 hours.',
    'Tracked shipping from our nearest warehouse.', 'Same price on your next order of this list.',
    'Every vial from one lot, one COA.', 'Packed cold, tracked door to door.',
    'Our best price this month.', 'Ships the same day if you accept before 2 pm our time.'
  ];
  function pctOff(list, total) { return list > 0 ? Math.max(0, Math.round((1 - total / list) * 1000) / 10) : 0; }
  // the vendor's own offer: unit factor (<= 1), shipping, and how it reads
  function offerFor(req, m, r) {
    var ship = shipFor(req.id, m.vendor), list = m.total + ship, gap = req.lowestListed ? list / req.lowestListed : 1;
    var k = gap > 1.1 && r() < 0.75 ? 'beat' : ['price', 'pct', 'freeship', 'price', 'pct', 'beat'][Math.floor(r() * 6)];
    var f, p, label;
    if (k === 'pct') { p = [5, 8, 10, 12, 15][Math.floor(r() * 5)]; f = 1 - p / 100; label = p + '% off the whole order'; }
    else if (k === 'freeship') { p = [0, 3, 4, 5, 6][Math.floor(r() * 5)]; f = 1 - p / 100; ship = 0; label = 'Free shipping' + (p ? ' + ' + p + '% off' : ''); }
    else if (k === 'beat' && req.lowestListed) {
      var target = req.lowestListed * (0.93 + r() * 0.04);
      f = Math.min(0.97, (target - ship) / m.total);
      if (f < 0.6) { f = 0.6 + r() * 0.05; }   // never a fire sale: the offer stays above 60% of list
      label = 'Beats the lowest listed price';
    } else { k = 'price'; f = 1 - (0.05 + r() * 0.1); label = 'Lower price'; }
    return { factor: f, ship: ship, kind: k, label: label };
  }
  function buildBid(req, m, o, extra) {
    var lines = m.lines.map(function (ln) { var unit = r2(ln.listing.price_vial * o.factor); return { compound: ln.item.compound, size: ln.item.size, qty: ln.item.qty, unit: unit, subtotal: r2(unit * ln.item.qty), price_mg: r2(unit / ln.listing.mg), list: ln.listing.price_vial }; });
    var sub = r2(lines.reduce(function (s, x) { return s + x.subtotal; }, 0)), total = r2(sub + o.ship), list = r2(m.total + shipFor(req.id, m.vendor));
    if (total > list) total = list;   // an offer is never above the vendor's own listed prices
    var b = {
      id: req.id + '-' + m.vendor.slug + (extra.revised ? '-r' : ''), requestId: req.id, vendor: m.vendor.slug, vendorName: m.vendor.name,
      greyScore: m.vendor.grey_score, lines: lines, subtotal: sub, shipping: o.ship, total: total, listTotal: list,
      saved: r2(list - total), savedPct: pctOff(list, total), beatsLowest: !!req.lowestListed && total < req.lowestListed - 0.005,
      offer: { kind: o.kind, label: o.label }, note: extra.note || '', respondedMin: extra.respondedMin || 0,
      leadDays: m.vendor.ship_days, terms: m.vendor.payments, revised: !!extra.revised, fromDesk: !!extra.fromDesk,
      savedVsFirst: extra.prev ? r2(extra.prev.total - total) : 0, status: 'open', at: Date.now()
    };
    return b;
  }
  function makeBid(req, m, revised, prev) {
    var r = seeded(req.id + m.vendor.slug + (revised ? 'r' : ''));
    var o = offerFor(req, m, seeded(req.id + m.vendor.slug + 'offer'));
    if (revised && prev) {   // one better offer: 3-8% under the first, same shipping (never raised)
      var better = 1 - (0.03 + r() * 0.05), firstF = prev.subtotal && m.total ? prev.subtotal / m.total : o.factor;
      o = { factor: Math.max(0.55, firstF * better), ship: prev.shipping, kind: 'better', label: 'Better offer' };
    }
    return buildBid(req, m, o, { revised: revised, prev: prev, note: NOTES[Math.floor(r() * NOTES.length)], respondedMin: 8 + Math.round(r() * (revised ? 120 : 600)) });
  }
  function matchFor(req, slug) { return BidList.match(req.items).vendors.filter(function (x) { return x.vendor.slug === slug; })[0] || null; }
  function findBid(bidId) { var out = {}; requests.forEach(function (r) { r.bids.forEach(function (b) { if (b.id === bidId) { out.req = r; out.bid = b; } }); }); return out; }
  function reserved(req, slug) { return !!(req.reserved && req.reserved[slug]); }
  function schedule(req) {
    var pending = req.matched.filter(function (s) { return !reserved(req, s) && !req.bids.some(function (b) { return b.vendor === s && !b.revised; }); });
    pending.forEach(function (slug, i) {
      var key = req.id + slug; if (timers[key]) return;
      var r = seeded(req.id + slug)();
      timers[key] = setTimeout(function () {
        delete timers[key];
        var live = Bids.get(req.id); if (!live || live.status !== 'open' || reserved(live, slug)) return;
        if (live.bids.some(function (b) { return b.vendor === slug && !b.revised; })) return;
        var m = matchFor(live, slug); if (!m) return;
        var bid = makeBid(live, m, false); live.bids.push(bid); saveReqs();
        emit('bid:new', { request: live, bid: bid });
      }, 1200 + i * 900 + Math.round(r * 2200));
    });
    var left = (req.expiresAt || 0) - Date.now(), ek = req.id + ':expiry';
    if (req.expiresAt && left > 0 && left < 2147483000 && !timers[ek]) timers[ek] = setTimeout(function () { delete timers[ek]; Bids.expire(req.id); }, left);
  }
  function clearTimers(req) { Object.keys(timers).forEach(function (k) { if (k.indexOf(req.id) === 0) { clearTimeout(timers[k]); delete timers[k]; } }); }
  function priceRequest(req) {   // lowest listed total on The Grey for these items (listed prices + that vendor's shipping)
    var lo = null, who = null;
    BidList.match(req.items).vendors.forEach(function (m) { if (m.belowFloor) return; var t = r2(m.total + shipFor(req.id, m.vendor)); if (lo == null || t < lo) { lo = t; who = m.vendor.slug; } });
    req.lowestListed = lo; req.lowestVendor = who;
  }
  function migrate(req) {   // requests saved by an earlier version of this preview
    if (!req.expiresAt) req.expiresAt = (req.createdAt || Date.now()) + BID_WINDOW_MS;
    if (req.lowestListed === undefined) priceRequest(req);
    req.bids.forEach(function (b) {
      if (b.listTotal == null) { var m = matchFor(req, b.vendor); b.listTotal = m ? r2(m.total + b.shipping) : b.total; b.saved = r2(Math.max(0, b.listTotal - b.total)); b.savedPct = pctOff(b.listTotal, b.total); b.beatsLowest = !!req.lowestListed && b.total < req.lowestListed - 0.005; }
      if (!b.offer) b.offer = b.revised ? { kind: 'better', label: 'Better offer' } : { kind: 'list', label: 'Listed prices' };
    });
  }
  var Bids = {
    WINDOW_MS: BID_WINDOW_MS,
    all: function () { return requests.slice().reverse(); },
    get: function (id) { return requests.filter(function (r) { return r.id === id; })[0] || null; },
    latest: function () { return requests.length ? requests[requests.length - 1] : null; },
    create: function (items, opts) {
      opts = opts || {}; items = (items || bidList).map(function (i) { return { compound: i.compound, size: i.size, qty: i.qty }; });
      if (!items.length) return { ok: false, error: 'Your Bid List is empty.' };
      var mt = BidList.match(items);
      if (!mt.vendors.length) return { ok: false, error: 'No single vendor has every item in stock.', blocking: mt.blocking };
      var pool = (opts.vendors && opts.vendors.length) || opts.includeAll ? mt.vendors : mt.vendors.filter(function (m) { return !m.belowFloor; });
      if (!pool.length) pool = mt.vendors;
      var matched = pool.map(function (m) { return m.vendor.slug; });
      if (opts.vendors && opts.vendors.length) matched = matched.filter(function (s) { return opts.vendors.indexOf(s) >= 0; });
      if (opts.max) matched = matched.slice(0, opts.max);
      if (!matched.length) return { ok: false, error: 'None of those vendors stocks every item.' };
      var now = Date.now();
      var req = { id: 'BR-' + (1000 + requests.length + 1) + '-' + Math.floor(Math.random() * 900 + 100), items: items, matched: matched, bids: [], status: 'open',
        createdAt: now, expiresAt: now + BID_WINDOW_MS, source: opts.source || 'bidlist' };
      if (opts.resubmitOf) req.resubmitOf = opts.resubmitOf;
      priceRequest(req);
      requests.push(req); saveReqs(); emit('bid:request', req); schedule(req);
      if (opts.clearList !== false && !opts.keepList) BidList.clear();
      return { ok: true, request: req };
    },
    /* the checkout choice: send the whole cart out to bid instead of buying at listed prices. The cart empties
       (opts.keepCart keeps it); if no single vendor stocks every line the error carries blocking. */
    fromCart: function (opts) {
      opts = opts || {}; var acc = {}, order = [];
      Cart.items().forEach(function (it) { var k = it.listing.compound + '|' + it.listing.size; if (!acc[k]) { acc[k] = { compound: it.listing.compound, size: it.listing.size, qty: 0 }; order.push(k); } acc[k].qty += it.qty; });
      if (!order.length) return { ok: false, error: 'Your cart is empty.' };
      var res = Bids.create(order.map(function (k) { return acc[k]; }), { keepList: true, source: 'checkout', vendors: opts.vendors, max: opts.max });
      if (res.ok && !opts.keepCart) Cart.clear();
      return res;
    },
    resume: function () {
      var now = Date.now();
      requests.forEach(function (r) { migrate(r); if (r.status === 'open') { if (r.expiresAt <= now) Bids.expire(r.id); else schedule(r); } });
      saveReqs();
    },
    timeLeft: function (req) { req = typeof req === 'string' ? Bids.get(req) : req; return req && req.status === 'open' ? Math.max(0, req.expiresAt - Date.now()) : 0; },
    responded: function (req) { req = typeof req === 'string' ? Bids.get(req) : req; return req ? req.matched.filter(function (s) { return req.bids.some(function (b) { return b.vendor === s && !b.revised; }); }).length : 0; },
    decline: function (bidId) {
      var f = findBid(bidId), req = f.req, bid = f.bid;
      if (!bid || bid.status !== 'open') return { ok: false };
      bid.status = 'declined'; saveReqs(); emit('bid:declined', { request: req, bid: bid });
      if (!bid.revised && !reserved(req, bid.vendor)) {
        var key = req.id + bid.vendor + ':rev';
        timers[key] = setTimeout(function () {
          delete timers[key];
          var m = matchFor(req, bid.vendor);
          if (!m || req.status !== 'open') return;
          var nb = makeBid(req, m, true, bid); req.bids.push(nb); saveReqs(); emit('bid:revised', { request: req, bid: nb, previous: bid });
        }, 1800);
      }
      return { ok: true };
    },
    accept: function (bidId) {
      var f = findBid(bidId), req = f.req, bid = f.bid;
      if (!bid || req.status !== 'open' || bid.status !== 'open') return { ok: false, error: bid && bid.status === 'declined' ? 'That offer was declined; accept the better one if it comes.' : bid && req && req.status === 'expired' ? 'The 24 hours ran out on that request.' : 'That offer is closed.' };
      bid.status = 'accepted'; req.status = 'accepted'; req.acceptedBid = bid.id; req.acceptedAt = Date.now();
      req.bids.forEach(function (b) { if (b !== bid && b.status === 'open') { b.status = 'closed'; b.closedReason = 'won-by-another'; } });
      req.order = { id: 'TG-' + String(Date.now()).slice(-6), tracking: 'GR' + String(Date.now()).slice(-9) + 'US', stage: 0 };
      clearTimers(req); saveReqs(); emit('bid:accepted', { request: req, bid: bid });
      if (window.Grey && window.Grey.wins) window.Grey.wins.addMine(req, bid);
      return { ok: true, request: req, bid: bid };
    },
    // the 24 hours are up (or the demo skipped ahead): the request comes back to the buyer
    expire: function (id) {
      var req = Bids.get(id); if (!req || req.status !== 'open') return { ok: false };
      req.status = 'expired'; req.expiredAt = Date.now(); req.expiresAt = Math.min(req.expiresAt, Date.now());
      req.bids.forEach(function (b) { if (b.status === 'open') { b.status = 'expired'; b.closedReason = 'window'; } });
      clearTimers(req); saveReqs(); emit('bid:expired', req); emit('bid:closed', req);
      return { ok: true, request: req, offers: req.bids.filter(function (b) { return b.status === 'expired'; }).length };
    },
    // "buy it at full price": the request's items into the cart at listed prices, from opts.vendor or the best-value vendor
    buyAtList: function (id, opts) {
      opts = opts || {}; var req = Bids.get(id); if (!req) return { ok: false, error: 'Request not found.' };
      var ms = BidList.match(req.items).vendors, m = opts.vendor ? ms.filter(function (x) { return x.vendor.slug === opts.vendor; })[0] : (ms.filter(function (x) { return !x.belowFloor; })[0] || ms[0]);
      if (!m) return { ok: false, error: 'No single vendor has every item in stock right now.' };
      m.lines.forEach(function (ln) { Cart.add(ln.listing.id, ln.item.qty); });
      req.fallback = { kind: 'cart', vendor: m.vendor.slug, at: Date.now() }; saveReqs();
      emit('bid:fallback', { request: req, vendor: m.vendor });
      return { ok: true, vendor: m.vendor, total: r2(m.total) };
    },
    // send the same items out again for a fresh 24 hours (to the same vendors unless opts.allVendors)
    resubmit: function (id, opts) {
      opts = opts || {}; var req = Bids.get(id); if (!req) return { ok: false, error: 'Request not found.' };
      if (req.status === 'open') return { ok: false, error: 'That request is still open.' };
      var res = Bids.create(req.items, { keepList: true, source: 'resubmit', resubmitOf: req.id, vendors: opts.allVendors ? null : req.matched });
      if (res.ok) { req.resubmittedAs = res.request.id; saveReqs(); }
      return res;
    },
    cancel: function (id) { var r = Bids.get(id); if (r && r.status === 'open') { r.status = 'cancelled'; clearTimers(r); saveReqs(); emit('bid:closed', r); } },
    best: function (req) {   // best open offer by a blend of price and Grey Score (price matters most)
      var open = (req.bids || []).filter(function (b) { return b.status === 'open'; });
      if (!open.length) return null;
      var lo = Math.min.apply(null, open.map(function (b) { return b.total; }));
      return open.map(function (b) { return { bid: b, value: (lo / b.total) * VALUE_PRICE + (b.greyScore / 10) * VALUE_SCORE }; }).sort(function (a, b) { return b.value - a.value; })[0].bid;
    },
    cheapest: function (req) { var open = (req.bids || []).filter(function (b) { return b.status === 'open'; }); open.sort(function (a, b) { return a.total - b.total; }); return open[0] || null; },
    // used by the Vendor Desk: a vendor's own offer, typed by hand. o: {kind 'total'|'pct'|'freeship', value, note}
    _deskOffer: function (req, slug, o) {
      var m = matchFor(req, slug); if (!m) return { ok: false, code: 'not-invited' };
      if (req.status !== 'open') return { ok: false, code: 'closed' };
      var mine = req.bids.filter(function (b) { return b.vendor === slug; }), last = mine[mine.length - 1];
      if (last && last.status === 'open') return { ok: false, code: 'already' };
      if (last && last.revised) return { ok: false, code: 'closed' };   // one better offer per vendor
      var q = deskQuote(req, m, o); if (!q.ok) return q;
      var prev = last && last.status === 'declined' ? last : null;
      var bid = buildBid(req, m, { factor: q.factor, ship: q.ship, kind: prev ? 'better' : q.kind, label: prev ? 'Better offer' : q.label }, { revised: !!prev, prev: prev, note: String(o.note || '').slice(0, 140), respondedMin: Math.max(1, Math.round((Date.now() - req.createdAt) / 60000)), fromDesk: true });
      req.bids.push(bid); saveReqs(); emit(prev ? 'bid:revised' : 'bid:new', prev ? { request: req, bid: bid, previous: prev } : { request: req, bid: bid });
      return { ok: true, bid: bid };
    }
  };
  function deskQuote(req, m, o) {
    var ship = m.ship != null ? m.ship : shipFor(req.id, m.vendor), sub = m.total, list = r2(sub + ship), v = +o.value || 0, f, kind, label;
    if (o.kind === 'total') { if (!(v > 0)) return { ok: false, code: 'empty' }; f = (v - ship) / sub; kind = 'price'; label = 'Lower price'; }
    else if (o.kind === 'freeship') { f = 1 - Math.max(0, v) / 100; ship = 0; kind = 'freeship'; label = 'Free shipping' + (v > 0 ? ' + ' + Math.round(v) + '% off' : ''); }
    else { if (!(v > 0)) return { ok: false, code: 'empty' }; f = 1 - v / 100; kind = 'pct'; label = Math.round(v) + '% off the whole order'; }
    var total = r2(sub * f + ship);
    if (f > 1 || total >= list) return { ok: false, code: 'above-list', listTotal: list };
    if (f < 0.5) return { ok: false, code: 'too-low', listTotal: list };
    if (req.lowestListed && total < req.lowestListed - 0.005) label = kind === 'freeship' ? label + ' · beats the lowest listed price' : 'Beats the lowest listed price';
    return { ok: true, factor: f, ship: ship, kind: kind, label: label, total: total, listTotal: list, saved: r2(list - total), savedPct: pctOff(list, total), beatsLowest: !!req.lowestListed && total < req.lowestListed - 0.005, lowestListed: req.lowestListed };
  }

  /* ---- Cart (direct buy at listing price; grouped by vendor at checkout) ---- */
  var cart = store.get('cart', []);
  function saveCart() { store.set('cart', cart); emit('cart:change', cart.slice()); }
  var Cart = {
    items: function () { return cart.map(function (i) { var l = lById[i.listingId]; return l ? { listing: l, vendor: vBySlug[l.vendor_slug], qty: i.qty, subtotal: +(l.price_vial * i.qty).toFixed(2) } : null; }).filter(Boolean); },
    count: function () { return cart.reduce(function (s, i) { return s + i.qty; }, 0); },
    add: function (listingId, qty) {
      var l = lById[listingId]; if (!l) return { ok: false, error: 'Listing not found' };
      if (!l.in_stock) return { ok: false, error: l.compound + ' ' + l.size + ' from ' + l.vendor + ' is out of stock.' };
      var ex = cart.filter(function (i) { return i.listingId === listingId; })[0];
      qty = Math.max(1, parseInt(qty, 10) || l.moq_n || 1);
      if (ex) ex.qty += qty; else cart.push({ listingId: listingId, qty: Math.max(qty, l.moq_n || 1) });
      saveCart(); return { ok: true };
    },
    setQty: function (listingId, qty) { cart.forEach(function (i) { if (i.listingId === listingId) i.qty = Math.max(1, parseInt(qty, 10) || 1); }); saveCart(); },
    remove: function (listingId) { cart = cart.filter(function (i) { return i.listingId !== listingId; }); saveCart(); },
    clear: function () { cart = []; saveCart(); },
    byVendor: function () {
      var g = {}; Cart.items().forEach(function (it) { (g[it.vendor.slug] = g[it.vendor.slug] || { vendor: it.vendor, items: [], subtotal: 0 }).items.push(it); g[it.vendor.slug].subtotal += it.subtotal; });
      return Object.keys(g).map(function (k) { g[k].subtotal = +g[k].subtotal.toFixed(2); return g[k]; });
    },
    total: function () { return +Cart.items().reduce(function (s, i) { return s + i.subtotal; }, 0).toFixed(2); },
    toBidList: function () { Cart.items().forEach(function (i) { BidList.add({ compound: i.listing.compound, size: i.listing.size, qty: i.qty }); }); }
  };

  /* ---- Public ledger of won bids (Grey.wins) ----
     What closed, when, which vendor won it, the items, the total and what the buyer saved against that vendor's listed
     prices. Never the buyer. Built from the real catalog and listed prices, so totals are believable:
       history  deterministic from the clock (5-minute slots over 7 days, busier in the last 24 hours), the same on reload
       live     while a page runs startLive(), an open lot closes every 8-16 s and a new one opens (demo pace)
       mine     the visitor's own accepted bids (mine: true; still no buyer name)
     feed({since, limit}) -> wins newest first. Win: {id, items[{compound, size, qty}], vendor, vendorName, greyScore,
       region, total, listTotal, saved, savedPct, invited, bids, offer {kind, label}, beatsLowest, at, tookMin, mine, live}
     open() -> lots still taking offers: {id, items, invited, offers, createdAt, closesAt, mine?}
     stats(windowMs) -> {count, saved, volume, avgPct, bestPct, topVendor {slug, name, count}, avgBids}
     Events: wins:new {win, lot?}, wins:open {lot}. */
  var POPULAR = ['Retatrutide', 'Tirzepatide', 'BPC-157', 'Semaglutide', 'TB-500', 'GHK-Cu', 'Retatrutide', 'BPC-157', 'Ipamorelin', 'CJC-1295',
    'MOTS-c', 'NAD+', 'Tesamorelin', 'Cagrilintide', 'Tirzepatide', 'Selank', 'Semax', 'Epithalon', '5-Amino-1MQ', 'AOD-9604', 'KPV', 'Thymosin Alpha-1',
    'DSIP', 'Sermorelin', 'Kisspeptin-10'];
  var QTYS = [5, 10, 10, 10, 20, 20, 25, 30, 40, 50, 50, 60, 100];
  var SLOT = 5 * 60e3, WEEK = 7 * DAY;
  function lotItems(r) {
    for (var t = 0; t < 8; t++) {
      var n = r() < 0.5 ? 1 : r() < 0.7 ? 2 : 3, items = [], used = {}, guard = 0;
      while (items.length < n && guard++ < 40) {
        var c = cByName[POPULAR[Math.floor(r() * POPULAR.length)].toLowerCase()]; if (!c || used[c.name]) { if (items.length && r() < 0.3) break; continue; }
        used[c.name] = 1; items.push({ compound: c.name, size: c.sizes[Math.floor(r() * c.sizes.length)], qty: QTYS[Math.floor(r() * QTYS.length)] });
      }
      var ms = BidList.match(items).vendors.filter(function (m) { return !m.belowFloor; });
      if (ms.length >= 2) return { items: items, ms: ms };
    }
    return null;
  }
  function settle(id, lot, r, at, extra) {   // a lot closes: who won it, at what
    var ms = lot.ms, invited = Math.min(ms.length, 3 + Math.floor(r() * 6)), bids = Math.max(1, invited - Math.floor(r() * 3));
    var top = ms.slice(0, Math.min(bids, 4)), w = top[Math.min(top.length - 1, Math.floor(Math.pow(r(), 1.8) * top.length))];
    var ship = w.vendor.ships_worldwide ? [18, 25, 35, 45][Math.floor(r() * 4)] : [12, 15, 20][Math.floor(r() * 3)];
    var lowest = Math.min.apply(null, ms.map(function (m) { return m.total; })) + ship;
    var kinds = ['price', 'pct', 'freeship', 'beat'], k = kinds[Math.floor(r() * 4)], d = 0.05 + r() * 0.17;
    var list = r2(w.total + ship), total = k === 'freeship' ? r2(w.total * (1 - d * 0.5)) : r2(list * (1 - d));
    if (k === 'beat' && total >= lowest) total = r2(lowest * (0.93 + r() * 0.04));
    if (total >= list) total = r2(list * 0.95);
    var label = { price: 'Lower price', pct: Math.round(pctOff(list, total)) + '% off the whole order', freeship: 'Free shipping', beat: 'Beats the lowest listed price' }[k];
    var win = { id: id, items: lot.items, vendor: w.vendor.slug, vendorName: w.vendor.name, greyScore: w.vendor.grey_score, region: w.vendor.region,
      total: total, listTotal: list, saved: r2(list - total), savedPct: pctOff(list, total), invited: invited, bids: bids,
      offer: { kind: k, label: label }, beatsLowest: total < lowest - 0.005, at: at, tookMin: 20 + Math.round(r() * 900), mine: false, live: false };
    for (var key in (extra || {})) win[key] = extra[key];
    return win;
  }
  var histCache = { slot: -1, list: [] };
  function history(now) {
    var cur = Math.floor(now / SLOT);
    if (histCache.slot === cur) return histCache.list;
    var out = [];
    for (var s = cur; s > cur - WEEK / SLOT; s--) {
      var age = now - s * SLOT, r = seeded('slot' + s), p = age < 2 * HOUR ? 0.55 : age < DAY ? 0.26 : 0.07;
      if (r() >= p) continue;
      var at = Math.min(now - 30e3, s * SLOT + Math.floor(r() * SLOT)), lot = lotItems(r);
      if (lot) out.push(settle('W-' + s, lot, r, at));
    }
    histCache = { slot: cur, list: out };
    return out;
  }
  var liveWins = store.get('wins.live', []), mineWins = store.get('wins.mine', []), lots = store.get('wins.lots', []);
  function saveLive() { var cut = Date.now() - DAY; liveWins = liveWins.filter(function (w) { return w.at > cut; }).slice(0, 60); store.set('wins.live', liveWins); }
  function newLot(seed, now) {
    var r = seeded('lot' + seed), l = lotItems(r); if (!l) return null;
    var age = Math.floor(r() * 20 * HOUR), invited = Math.min(l.ms.length, 3 + Math.floor(r() * 6));
    return { id: 'L-' + seed, items: l.items, invited: invited, offers: Math.min(invited, 1 + Math.floor(r() * invited)), createdAt: now - age, closesAt: now - age + DAY };
  }
  function topUpLots(now) {
    lots = lots.filter(function (l) { return l.closesAt > now; });
    var seed = store.get('wins.lotseed', Math.floor(now / 1000));
    while (lots.length < 8) { var l = newLot(seed++, now); if (l) lots.push(l); }
    store.set('wins.lotseed', seed); store.set('wins.lots', lots);
  }
  var liveTimer = null, liveUsers = 0;
  function tickLive() {
    var now = Date.now(); topUpLots(now);
    var pick = lots.splice(Math.floor(seeded('pick' + now)() * lots.length), 1)[0];
    if (pick) {
      var r = seeded('settle' + pick.id), ms = BidList.match(pick.items).vendors.filter(function (m) { return !m.belowFloor; });
      if (ms.length) {
        var win = settle('W-' + pick.id, { items: pick.items, ms: ms }, r, now, { live: true, invited: pick.invited, bids: Math.max(pick.offers, 1), tookMin: Math.max(1, Math.round((now - pick.createdAt) / 60000)) });
        liveWins.unshift(win); saveLive(); emit('wins:new', { win: win, lot: pick });
      }
    }
    topUpLots(now); emit('wins:open', { lot: lots[lots.length - 1] });
    liveTimer = setTimeout(tickLive, 8000 + Math.round(seeded('next' + now)() * 8000));
  }
  var Wins = {
    feed: function (o) {
      o = o || {}; var now = Date.now(), since = o.since != null ? now - o.since : now - WEEK;
      var all = mineWins.concat(liveWins, history(now)).filter(function (w) { return w.at >= since && w.at <= now + 1000; });
      all.sort(function (a, b) { return b.at - a.at; });
      return o.limit ? all.slice(0, o.limit) : all;
    },
    open: function () {
      var now = Date.now(); topUpLots(now);
      var mine = requests.filter(function (q) { return q.status === 'open'; }).map(function (q) { return { id: q.id, items: q.items, invited: q.matched.length, offers: Bids.responded(q), createdAt: q.createdAt, closesAt: q.expiresAt, mine: true }; });
      return mine.concat(lots.slice().sort(function (a, b) { return a.closesAt - b.closesAt; }));
    },
    stats: function (windowMs) {
      var list = Wins.feed({ since: windowMs || DAY }), n = list.length, by = {};
      if (!n) return { count: 0, saved: 0, volume: 0, avgPct: 0, bestPct: 0, topVendor: null, avgBids: 0 };
      list.forEach(function (w) { (by[w.vendor] = by[w.vendor] || { slug: w.vendor, name: w.vendorName, count: 0 }).count++; });
      var top = Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.count - a.count; })[0];
      return { count: n, saved: r2(list.reduce(function (s, w) { return s + w.saved; }, 0)), volume: r2(list.reduce(function (s, w) { return s + w.total; }, 0)),
        avgPct: Math.round(list.reduce(function (s, w) { return s + w.savedPct; }, 0) / n * 10) / 10, bestPct: Math.max.apply(null, list.map(function (w) { return w.savedPct; })),
        topVendor: top, avgBids: Math.round(list.reduce(function (s, w) { return s + w.bids; }, 0) / n * 10) / 10 };
    },
    addMine: function (req, bid) {
      var w = { id: 'W-' + req.id, items: req.items, vendor: bid.vendor, vendorName: bid.vendorName, greyScore: bid.greyScore, region: (vBySlug[bid.vendor] || {}).region,
        total: bid.total, listTotal: bid.listTotal || bid.total, saved: bid.saved || 0, savedPct: bid.savedPct || 0, invited: req.matched.length,
        bids: req.bids.filter(function (b) { return !b.revised; }).length, offer: bid.offer || { kind: 'price', label: 'Lower price' }, beatsLowest: !!bid.beatsLowest,
        at: req.acceptedAt || Date.now(), tookMin: Math.max(1, Math.round(((req.acceptedAt || Date.now()) - req.createdAt) / 60000)), mine: true, live: true };
      mineWins = [w].concat(mineWins.filter(function (x) { return x.id !== w.id; })).slice(0, 30); store.set('wins.mine', mineWins);
      emit('wins:new', { win: w }); return w;
    },
    startLive: function () { liveUsers++; if (!liveTimer) liveTimer = setTimeout(tickLive, 4000); },
    stopLive: function () { liveUsers = Math.max(0, liveUsers - 1); if (!liveUsers && liveTimer) { clearTimeout(liveTimer); liveTimer = null; } },
    get: function (id) { return Wins.feed().filter(function (w) { return w.id === id; })[0] || null; }
  };

  /* ---- Vendor Desk (Grey.desk): what a vendor sees when buyers send bid requests ----
     The visitor acts as one vendor (default: a China-based vendor invited to their latest open request, else Fjord
     Peptides). The inbox mixes the visitor's own requests (real: an offer typed here lands in their bid room) with a
     handful of other buyers' requests (simulated: the outcome comes back in a few seconds). Buyers are never named.
     vendor() / setVendor(slug)   inbox(slug?) -> invitations, newest first, open ones first
     Invitation: {id, real, items, invited, createdAt, expiresAt, status 'new'|'offered'|'better'|'won'|'lost'|'expired'|'passed',
       myBid?, listTotal, lowestListed, order?}   ('better' = the buyer declined and asked for a better offer;
       'lost' = "won by another vendor"; the vendor never learns who)
     open(id) -> reserve a real request so this vendor answers by hand (its automatic offer is held back)
     quote(id, offer) -> {ok, total, listTotal, saved, savedPct, beatsLowest, label} | {ok:false, code}   (live preview)
     offer(id, offer) -> {ok, bid?} | {ok:false, code: 'empty'|'above-list'|'too-low'|'closed'|'already'|'not-invited'}
       offer: {kind: 'total' (value = order total in $) | 'pct' (value = % off) | 'freeship' (value = extra % off, optional), note}
     Events: desk:change {vendor}. */
  var deskSims = store.get('desk.sims', {});
  function saveSims() { store.set('desk.sims', deskSims); }
  function deskDefault() {
    var open = requests.filter(function (q) { return q.status === 'open'; }).pop();
    if (open) { var cn = open.matched.filter(function (s) { return (vBySlug[s] || {}).region === 'China'; })[0]; return cn || open.matched[0]; }
    return 'fjord-peptides';
  }
  function simsFor(slug) {
    var day = Math.floor(Date.now() / DAY), key = slug + ':' + day;
    if (deskSims[key]) return deskSims[key];
    var v = vBySlug[slug], r = seeded('desk' + key), out = [], now = Date.now(), plan = ['new', 'new', 'offered', 'won', 'lost', 'expired'];
    for (var t = 0; t < 40 && out.length < plan.length; t++) {
      var n = r() < 0.6 ? 1 : 2, items = [], used = {};
      for (var j = 0; j < n; j++) { var l = v.listings.filter(function (x) { return x.in_stock && !used[x.compound]; }); if (!l.length) break; l = l[Math.floor(r() * l.length)]; used[l.compound] = 1; items.push({ compound: l.compound, size: l.size, qty: QTYS[Math.floor(r() * QTYS.length)] }); }
      var ms = BidList.match(items).vendors; if (!ms.some(function (m) { return m.vendor.slug === slug; }) || ms.length < 2) continue;
      var st = plan[out.length], age = st === 'expired' ? DAY + Math.floor(r() * 6 * HOUR) : st === 'new' ? Math.floor(r() * 3 * HOUR) : Math.floor((2 + r() * 14) * HOUR);
      var mine = ms.filter(function (m) { return m.vendor.slug === slug; })[0], ship = v.ships_worldwide ? 25 : 15, list = r2(mine.total + ship);
      var lowest = r2(Math.min.apply(null, ms.map(function (m) { return m.total; })) + ship);
      var inv = { id: 'INV-' + slug.slice(0, 3).toUpperCase() + '-' + (4100 + out.length + day % 500), real: false, items: items, invited: Math.min(ms.length, 3 + Math.floor(r() * 4)),
        createdAt: now - age, expiresAt: now - age + DAY, status: st, listTotal: list, lowestListed: lowest };
      if (st !== 'new' && st !== 'expired') { var tot = r2(list * (0.86 + r() * 0.08)); inv.myBid = { total: tot, saved: r2(list - tot), savedPct: pctOff(list, tot), label: 'Lower price', at: now - age + 40 * 60e3 }; }
      if (st === 'won') inv.order = { id: 'TG-' + (700000 + Math.floor(r() * 99999)), stage: 1 };
      out.push(inv);
    }
    deskSims[key] = out; saveSims(); return out;
  }
  function realInv(q, slug) {
    var m = matchFor(q, slug); if (!m) return null;
    var mine = q.bids.filter(function (b) { return b.vendor === slug; }), last = mine[mine.length - 1], st;
    if (q.status === 'accepted') st = last && last.status === 'accepted' ? 'won' : 'lost';
    else if (q.status === 'expired') st = 'expired';
    else if (q.status === 'cancelled') st = 'expired';
    else if (!last) st = 'new';
    else if (last.status === 'open') st = 'offered';
    else if (last.status === 'declined') st = last.revised ? 'passed' : 'better';
    else st = 'lost';
    return { id: q.id, real: true, items: q.items, invited: q.matched.length, createdAt: q.createdAt, expiresAt: q.expiresAt, status: st, myBid: last || null,
      listTotal: r2(m.total + shipFor(q.id, m.vendor)), lowestListed: q.lowestListed, order: st === 'won' ? q.order : null, reserved: reserved(q, slug) };
  }
  var Desk = {
    vendor: function () { var s = store.get('desk.vendor', null); return vBySlug[s] ? s : deskDefault(); },
    setVendor: function (slug) { if (!vBySlug[slug]) return false; store.set('desk.vendor', slug); emit('desk:change', { vendor: slug }); return true; },
    inbox: function (slug) {
      slug = slug || Desk.vendor();
      var real = requests.filter(function (q) { return q.matched.indexOf(slug) >= 0; }).map(function (q) { return realInv(q, slug); }).filter(Boolean);
      var all = real.reverse().concat(simsFor(slug)), rank = { 'new': 0, better: 1, offered: 2, won: 3, lost: 4, passed: 5, expired: 6 };
      return all.sort(function (a, b) { return (rank[a.status] - rank[b.status]) || (b.createdAt - a.createdAt); });
    },
    get: function (id, slug) { return Desk.inbox(slug).filter(function (i) { return i.id === id; })[0] || null; },
    open: function (id, slug) {
      slug = slug || Desk.vendor(); var q = Bids.get(id); if (!q || q.status !== 'open' || q.matched.indexOf(slug) < 0) return { ok: false };
      q.reserved = q.reserved || {}; q.reserved[slug] = 1;
      var k = q.id + slug; if (timers[k]) { clearTimeout(timers[k]); delete timers[k]; }
      if (timers[k + ':rev']) { clearTimeout(timers[k + ':rev']); delete timers[k + ':rev']; }
      saveReqs(); return { ok: true };
    },
    /* "Answer as a vendor (demo)" from the buyer's bid room: hand one invited vendor to the visitor. Prefers a vendor
       that hasn't answered yet (China first); if all have, that vendor's automatic offer is taken back so the visitor
       can type it by hand. Sets the desk's acting vendor and reserves the request. -> {ok, vendor} */
    answer: function (id) {
      var q = Bids.get(id); if (!q || q.status !== 'open') return { ok: false };
      var cn = function (s) { return (vBySlug[s] || {}).region === 'China' ? 0 : 1; };
      var order = q.matched.slice().sort(function (a, b) { return cn(a) - cn(b); });
      var slug = order.filter(function (s) { return !q.bids.some(function (b) { return b.vendor === s; }); })[0];
      if (!slug) {
        slug = order.filter(function (s) { var bs = q.bids.filter(function (b) { return b.vendor === s; }); return bs.length === 1 && bs[0].status === 'open' && !bs[0].fromDesk; })[0];
        if (!slug) return { ok: false };
        q.bids = q.bids.filter(function (b) { return b.vendor !== slug; }); saveReqs(); emit('bid:closed', q);
      }
      Desk.open(id, slug); store.set('desk.vendor', slug); emit('desk:change', { vendor: slug });
      return { ok: true, vendor: slug };
    },
    quote: function (id, o, slug) {
      slug = slug || Desk.vendor(); var q = Bids.get(id);
      if (q) { var m = matchFor(q, slug); return m ? deskQuote(q, m, o) : { ok: false, code: 'not-invited' }; }
      var inv = Desk.get(id, slug); if (!inv) return { ok: false, code: 'not-invited' };
      var ship = (vBySlug[slug].ships_worldwide ? 25 : 15), sub = inv.listTotal - ship;
      return deskQuote({ id: id, lowestListed: inv.lowestListed, status: 'open' }, { vendor: vBySlug[slug], total: sub, ship: ship }, o);
    },
    offer: function (id, o, slug) {
      slug = slug || Desk.vendor(); var q = Bids.get(id), res;
      if (q) { Desk.open(id, slug); res = Bids._deskOffer(q, slug, o); if (res.ok) emit('desk:change', { vendor: slug }); return res; }
      var list = simsFor(slug), inv = list.filter(function (i) { return i.id === id; })[0];
      if (!inv) return { ok: false, code: 'not-invited' };
      if (inv.status !== 'new' && inv.status !== 'better') return { ok: false, code: inv.status === 'offered' ? 'already' : 'closed' };
      var qt = Desk.quote(id, o, slug); if (!qt.ok) return qt;
      inv.status = 'offered'; inv.myBid = { total: qt.total, saved: qt.saved, savedPct: qt.savedPct, label: qt.label, note: String(o.note || '').slice(0, 140), at: Date.now() }; saveSims();
      emit('desk:change', { vendor: slug });
      setTimeout(function () {   // another buyer decides: a strong offer usually wins
        var win = qt.beatsLowest ? seeded(id + qt.total)() < 0.8 : seeded(id + qt.total)() < 0.35;
        inv.status = win ? 'won' : 'lost'; if (win) inv.order = { id: 'TG-' + String(Date.now()).slice(-6), stage: 0 };
        saveSims(); emit('desk:change', { vendor: slug, invitation: inv, outcome: inv.status });
      }, 4500);
      return { ok: true, invitation: inv };
    },
    stats: function (slug) {
      var list = Desk.inbox(slug);
      return { open: list.filter(function (i) { return i.status === 'new' || i.status === 'better'; }).length, waiting: list.filter(function (i) { return i.status === 'offered'; }).length,
        won: list.filter(function (i) { return i.status === 'won'; }).length, lost: list.filter(function (i) { return i.status === 'lost'; }).length };
    }
  };
  ['bid:new', 'bid:revised', 'bid:declined', 'bid:accepted', 'bid:expired', 'bid:request'].forEach(function (e) { on(e, function () { emit('desk:change', { vendor: Desk.vendor() }); }); });

  /* ---- support tickets (Luca escalations) ---- */
  var tickets = store.get('tickets', []);
  var Tickets = {
    all: function () { return tickets.slice().reverse(); },
    create: function (t) {   // {topic, summary, vendor?, order?, priority?}
      var tk = { id: 'GS-' + (4200 + tickets.length + 1), topic: t.topic || 'General', summary: t.summary || '', vendor: t.vendor || null, order: t.order || null,
        priority: t.priority || 'normal', status: 'open', createdAt: Date.now(), eta: t.priority === 'high' ? 'within 2 hours' : 'within 24 hours' };
      tickets.push(tk); store.set('tickets', tickets); emit('ticket:new', tk); return tk;
    }
  };

  /* ---- user prefs (country, role) for personal-shopper context ---- */
  var Prefs = {
    get: function (k) { return store.get('pref.' + k, null); },
    set: function (k, v) { store.set('pref.' + k, v); emit('pref:change', { key: k, value: v }); }
  };

  /* ---- tiny toast (optional; options may restyle .grey-toast) ---- */
  function toast(msg, kind) {
    var el = document.createElement('div'); el.className = 'grey-toast' + (kind ? ' grey-toast--' + kind : ''); el.setAttribute('role', 'status'); el.textContent = msg;
    document.body.appendChild(el); requestAnimationFrame(function () { el.classList.add('is-in'); });
    setTimeout(function () { el.classList.remove('is-in'); setTimeout(function () { el.remove(); }, 400); }, 2600);
  }

  window.Grey = {
    data: D, root: root, on: on, off: off, emit: emit, store: store, fmt: fmt,
    vendors: function () { return vendors; }, vendor: function (slug) { return vBySlug[slug] || vByName[String(slug || '').toLowerCase()] || null; },
    compounds: function () { return compounds; }, compound: function (x) { return cBySlug[x] || cByName[String(x || '').toLowerCase()] || findCompound(x); },
    listing: function (id) { return lById[id] || null; }, listings: listings, coas: coas, bestCoa: bestCoa,
    findCompound: findCompound, findCompounds: findCompounds, findVendors: findVendors, brands: D.brands,
    cheapest: cheapest, bestValue: bestValue, hasCoa: hasCoa, bestTested: bestTested, shipsTo: shipsTo, rankedVendors: rankedVendors, search: search,
    SCORE_FLOOR: SCORE_FLOOR, VALUE_RULE: { price: VALUE_PRICE, score: VALUE_SCORE, label: '65% price, 35% Grey Score' },
    isPlaceholder: function (v) { return !!PLACEHOLDER[typeof v === 'string' ? v : v && v.slug]; }, bidList: BidList, bids: Bids, cart: Cart, tickets: Tickets, prefs: Prefs, toast: toast,
    wins: Wins, desk: Desk, BID_WINDOW_HOURS: 24, BID_WINDOW_MS: BID_WINDOW_MS,
    countries: function () { var s = {}; vendors.forEach(function (v) { s[v.region] = 1; }); D.heat.forEach(function (h) { s[h.country] = 1; }); return Object.keys(s).sort(); }
  };
  Bids.resume();
})();
